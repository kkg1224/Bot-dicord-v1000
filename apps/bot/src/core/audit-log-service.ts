import { ChannelType, type EmbedBuilder, type Guild } from 'discord.js';
import { buildCacheKey, CACHE_TTL, toError, type CacheStore, type Logger } from '@nexus/core';
import type { LogSettings, SettingsRepository } from '@nexus/database';

/** أنواع قنوات السجلات المدعومة. */
export type LogChannelKind =
  | 'moderation'
  | 'protection'
  | 'member'
  | 'message'
  | 'server'
  | 'voice';

/**
 * خدمة السجلات المركزية: ترسل الأحداث إلى القنوات المُعدّة في كل خادم،
 * ولا تُفشل العملية الأساسية عند تعذّر الإرسال.
 */
export class AuditLogService {
  private static readonly CACHE_NAMESPACE = 'log-settings';

  public constructor(
    private readonly settings: SettingsRepository,
    private readonly cache: CacheStore,
    private readonly logger: Logger,
  ) {}

  /** إرسال رسالة سجلّ إلى القناة المخصّصة للنوع المطلوب. */
  public async dispatch(guild: Guild, kind: LogChannelKind, embed: EmbedBuilder): Promise<void> {
    const settings = await this.getSettings(guild.id);
    if (!AuditLogService.isKindEnabled(settings, kind)) {
      return;
    }
    const channelId = AuditLogService.resolveChannelId(settings, kind);
    if (channelId === null) {
      return;
    }
    try {
      const channel = await guild.channels.fetch(channelId);
      if (channel === null || channel.type !== ChannelType.GuildText) {
        return;
      }
      await channel.send({ embeds: [embed] });
    } catch (error) {
      this.logger.warn(
        { guildId: guild.id, kind, error: toError(error).message },
        'تعذّر إرسال رسالة السجلّ إلى القناة المحدّدة',
      );
    }
  }

  /** قراءة إعدادات السجلات من الكاش (تُستخدم لفحص وضع «بلا محتوى»). */
  public async resolveSettings(guildId: string): Promise<LogSettings> {
    return this.getSettings(guildId);
  }

  /** إبطال كاش إعدادات السجلات بعد تعديلها. */
  public async invalidate(guildId: string): Promise<void> {
    await this.cache.delete(buildCacheKey(AuditLogService.CACHE_NAMESPACE, guildId));
  }

  private async getSettings(guildId: string): Promise<LogSettings> {
    return this.cache.getOrSet(
      buildCacheKey(AuditLogService.CACHE_NAMESPACE, guildId),
      CACHE_TTL.MEDIUM,
      () => this.settings.getLogSettings(guildId),
    );
  }

  private static resolveChannelId(settings: LogSettings, kind: LogChannelKind): string | null {
    switch (kind) {
      case 'moderation':
        return settings.moderationChannelId;
      case 'protection':
        return settings.protectionChannelId;
      case 'member':
        return settings.memberChannelId;
      case 'message':
        return settings.messageChannelId ?? settings.memberChannelId;
      case 'server':
        return settings.serverChannelId ?? settings.memberChannelId;
      case 'voice':
        return settings.voiceChannelId ?? settings.memberChannelId;
    }
  }

  /** هل نوع الحدث مُفعّل في إعدادات الخادم؟ */
  private static isKindEnabled(settings: LogSettings, kind: LogChannelKind): boolean {
    switch (kind) {
      case 'moderation':
      case 'protection':
        return true;
      case 'member':
        return settings.logMemberEvents;
      case 'message':
        return settings.logMessageEvents;
      case 'server':
        return settings.logServerEvents;
      case 'voice':
        return settings.logVoiceEvents;
    }
  }
}
