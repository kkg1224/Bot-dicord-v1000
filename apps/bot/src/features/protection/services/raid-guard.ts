import { EmbedBuilder, type Guild, type GuildMember } from 'discord.js';
import { toError, type Translator } from '@nexus/core';
import type { AntiRaidAction, AntiRaidSettings } from '@nexus/database';
import type { ServiceContainer } from '../../../core/container.js';
import { EMBED_COLORS } from '../../../core/embeds.js';
import { JoinTracker } from './join-tracker.js';

const MINUTE_MS = 60_000;

/** تسميات عربية لإجراءات الحماية. */
export const ANTI_RAID_ACTION_LABELS_AR: Readonly<Record<AntiRaidAction, string>> = {
  ALERT_ONLY: 'تنبيه فقط',
  TIMEOUT: 'إسكات مؤقّت',
  KICK: 'طرد',
  BAN: 'حظر',
};

/**
 * حارس الاجتياح: يرصد موجات الانضمام والحسابات الحديثة،
 * وينفّذ الإجراء المُعدّ ويسجّل الحادثة ويُنبّه المشرفين.
 */
export class RaidGuard {
  private readonly tracker = new JoinTracker();

  public constructor(private readonly services: ServiceContainer) {}

  /**
   * معالجة انضمام عضو.
   * تُعيد true إذا اتُّخذ إجراء بحق العضو (فيُمنع الترحيب والرتب التلقائية).
   */
  public async handleJoin(member: GuildMember): Promise<boolean> {
    const settings = await this.services.repositories.antiRaid.getSettings(member.guild.id);
    if (!settings.enabled) {
      return false;
    }

    if (await this.enforceAccountAge(member, settings)) {
      return true;
    }
    if (settings.lockdownActive) {
      await this.applyAction(member, settings, 'وضع الطوارئ مُفعّل');
      await this.services.joinGate.block(member.guild.id, member.id);
      return true;
    }
    return this.detectRaid(member, settings);
  }

  /** إنهاء وضع الطوارئ عند انتهاء مدّته. */
  public async releaseLockdownIfExpired(guild: Guild): Promise<void> {
    const settings = await this.services.repositories.antiRaid.getSettings(guild.id);
    if (
      !settings.lockdownActive ||
      settings.lockdownUntil === null ||
      settings.lockdownUntil.getTime() > Date.now()
    ) {
      return;
    }
    await this.services.repositories.antiRaid.updateSettings(guild.id, {
      lockdownActive: false,
      lockdownUntil: null,
    });
    const translator = await this.getTranslator(guild.id);
    await this.alert(
      guild,
      settings,
      new EmbedBuilder()
        .setColor(EMBED_COLORS.SUCCESS)
        .setTitle('انتهاء وضع الطوارئ')
        .setDescription(translator.translate('protection.antiraid.lockdownOff'))
        .setTimestamp(new Date()),
    );
  }

  /** رفض الحسابات الأحدث من الحد الأدنى المسموح. */
  private async enforceAccountAge(
    member: GuildMember,
    settings: AntiRaidSettings,
  ): Promise<boolean> {
    if (settings.minimumAccountAgeDays <= 0) {
      return false;
    }
    const accountAgeMs = Date.now() - member.user.createdTimestamp;
    if (accountAgeMs >= settings.minimumAccountAgeDays * 86_400_000) {
      return false;
    }

    await this.services.joinGate.block(member.guild.id, member.id);
    await this.applyAction(member, settings, 'حساب أحدث من الحد الأدنى المسموح');
    await this.services.repositories.antiRaid.recordIncident({
      guildId: member.guild.id,
      memberCount: 1,
      actionTaken: settings.action,
      affectedUserIds: [member.id],
      notes: `عمر الحساب أقل من ${settings.minimumAccountAgeDays} يوم`,
    });
    const translator = await this.getTranslator(member.guild.id);
    await this.alert(
      member.guild,
      settings,
      new EmbedBuilder()
        .setColor(EMBED_COLORS.WARNING)
        .setTitle('رفض حساب حديث')
        .setDescription(
          `${translator.translate('protection.antiraid.accountTooNew', {
            days: settings.minimumAccountAgeDays,
          })}\n<@${member.id}> (${member.user.tag})`,
        )
        .setTimestamp(new Date()),
    );
    return true;
  }

  /** رصد موجة انضمام تتجاوز الحد خلال النافذة الزمنية. */
  private async detectRaid(member: GuildMember, settings: AntiRaidSettings): Promise<boolean> {
    const windowMs = settings.intervalSeconds * 1_000;
    const recentUserIds = this.tracker.record(member.guild.id, member.id, windowMs);
    if (recentUserIds.length < settings.joinThreshold) {
      return false;
    }
    this.tracker.reset(member.guild.id);

    for (const userId of recentUserIds) {
      await this.services.joinGate.block(member.guild.id, userId);
    }

    const affected: string[] = [];
    for (const userId of recentUserIds) {
      const suspect = await member.guild.members.fetch(userId).catch(() => null);
      if (suspect === null) {
        continue;
      }
      const applied = await this.applyAction(suspect, settings, 'رصد اجتياح للخادم');
      if (applied) {
        affected.push(userId);
      }
    }

    const lockdownUntil = settings.lockdownEnabled
      ? new Date(Date.now() + settings.punishmentDurationMinutes * MINUTE_MS)
      : null;
    if (settings.lockdownEnabled) {
      await this.services.repositories.antiRaid.updateSettings(member.guild.id, {
        lockdownActive: true,
        lockdownUntil,
      });
    }

    await this.services.repositories.antiRaid.recordIncident({
      guildId: member.guild.id,
      memberCount: recentUserIds.length,
      actionTaken: settings.action,
      affectedUserIds: affected,
      notes: `تجاوز حد ${settings.joinThreshold} انضمام خلال ${settings.intervalSeconds} ثانية`,
    });

    const translator = await this.getTranslator(member.guild.id);
    const description = [
      translator.translate('protection.antiraid.detected', {
        count: recentUserIds.length,
        seconds: settings.intervalSeconds,
      }),
      translator.translate('protection.antiraid.actionTaken', {
        action: ANTI_RAID_ACTION_LABELS_AR[settings.action],
        count: affected.length,
      }),
      settings.lockdownEnabled ? translator.translate('protection.antiraid.lockdownOn') : '',
    ]
      .filter((line) => line.length > 0)
      .join('\n');

    await this.alert(
      member.guild,
      settings,
      new EmbedBuilder()
        .setColor(EMBED_COLORS.ERROR)
        .setTitle('🚨 رصد اجتياح')
        .setDescription(description)
        .setTimestamp(new Date()),
    );
    return true;
  }

  /** تنفيذ الإجراء المُعدّ على عضو واحد. */
  private async applyAction(
    member: GuildMember,
    settings: AntiRaidSettings,
    reason: string,
  ): Promise<boolean> {
    if (settings.action === 'ALERT_ONLY') {
      return false;
    }
    try {
      switch (settings.action) {
        case 'TIMEOUT':
          if (member.moderatable) {
            await member.timeout(settings.punishmentDurationMinutes * MINUTE_MS, reason);
            return true;
          }
          return false;
        case 'KICK':
          if (member.kickable) {
            await member.kick(reason);
            return true;
          }
          return false;
        case 'BAN':
          if (member.bannable) {
            await member.ban({ reason });
            return true;
          }
          return false;
      }
    } catch (error) {
      this.services.logger.warn(
        { guildId: member.guild.id, userId: member.id, message: toError(error).message },
        'تعذّر تنفيذ إجراء الحماية على العضو',
      );
      return false;
    }
  }

  /** إرسال التنبيه إلى قناة الحماية المخصّصة أو قناة السجلات. */
  private async alert(
    guild: Guild,
    settings: AntiRaidSettings,
    embed: EmbedBuilder,
  ): Promise<void> {
    if (settings.alertChannelId !== null) {
      const channel = await guild.channels.fetch(settings.alertChannelId).catch(() => null);
      if (channel !== null && channel.isTextBased()) {
        await channel.send({ embeds: [embed] }).catch((error: unknown) => {
          this.services.logger.warn(
            { guildId: guild.id, message: toError(error).message },
            'تعذّر إرسال تنبيه الحماية',
          );
        });
        return;
      }
    }
    await this.services.auditLog.dispatch(guild, 'protection', embed);
  }

  /** مترجم بلغة الخادم المخزّنة مؤقتاً. */
  private async getTranslator(guildId: string): Promise<Translator> {
    const locale = await this.services.guildContext.getLocale(guildId);
    return this.services.translatorFor(locale);
  }
}
