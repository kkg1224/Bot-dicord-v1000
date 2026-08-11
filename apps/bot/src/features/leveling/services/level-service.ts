import { ChannelType, type Guild, type GuildMember, type Message } from 'discord.js';
import { buildCacheKey, toError } from '@nexus/core';
import type { LevelSettings } from '@nexus/database';
import type { ServiceContainer } from '../../../core/container.js';
import { calculateLevel } from './level-formula.js';

/** بادئة مفاتيح الكاش الخاصة بفترة الانتظار بين منح النقاط. */
const XP_COOLDOWN_NAMESPACE = 'leveling:cooldown';
/** بادئة مفاتيح الكاش الخاصة بإعدادات المستويات. */
const SETTINGS_NAMESPACE = 'leveling:settings';
const SETTINGS_TTL_MS = 60_000;

/** اختيار عدد نقاط عشوائي ضمن المدى المضبوط مع تطبيق المضاعِف. */
function pickExperienceAmount(settings: LevelSettings): number {
  const minimum = Math.min(settings.minXpPerMessage, settings.maxXpPerMessage);
  const maximum = Math.max(settings.minXpPerMessage, settings.maxXpPerMessage);
  const base = minimum + Math.floor(Math.random() * (maximum - minimum + 1));
  return Math.max(1, Math.round((base * settings.multiplierPercent) / 100));
}

/** استبدال متغيّرات نص إعلان الارتقاء. */
function renderAnnouncement(template: string, member: GuildMember, level: number): string {
  return template
    .split('{user}')
    .join(member.toString())
    .split('{user.name}')
    .join(member.displayName)
    .split('{level}')
    .join(String(level))
    .split('{server}')
    .join(member.guild.name);
}

/**
 * خدمة نظام المستويات: منح النقاط، حساب الارتقاء،
 * منح مكافآت الرتب، وإعلان الارتقاء في القناة المناسبة.
 */
export class LevelService {
  public constructor(private readonly services: ServiceContainer) {}

  /** جلب إعدادات المستويات مع تخزين مؤقت قصير لتقليل استعلامات قاعدة البيانات. */
  public async getSettings(guildId: string): Promise<LevelSettings> {
    return this.services.cache.getOrSet(
      buildCacheKey(SETTINGS_NAMESPACE, guildId),
      SETTINGS_TTL_MS,
      async () => this.services.repositories.levels.getSettings(guildId),
    );
  }

  /** إبطال كاش الإعدادات بعد أي تعديل. */
  public async invalidateSettings(guildId: string): Promise<void> {
    await this.services.cache.delete(buildCacheKey(SETTINGS_NAMESPACE, guildId));
  }

  /** هل القناة أو رتب العضو مستثناة من احتساب النقاط؟ */
  private isIgnored(settings: LevelSettings, message: Message<true>): boolean {
    if (settings.ignoredChannelIds.includes(message.channelId)) {
      return true;
    }
    const parentId = message.channel.isThread() ? message.channel.parentId : null;
    if (parentId !== null && settings.ignoredChannelIds.includes(parentId)) {
      return true;
    }
    const member = message.member;
    if (member === null) {
      return false;
    }
    return settings.ignoredRoleIds.some((roleId) => member.roles.cache.has(roleId));
  }

  /** منح نقاط رسالة واحدة مع احترام فترة الانتظار. */
  public async grantMessageExperience(message: Message<true>): Promise<void> {
    const member = message.member;
    if (member === null || member.user.bot) {
      return;
    }
    const settings = await this.getSettings(message.guildId);
    if (!settings.enabled || this.isIgnored(settings, message)) {
      return;
    }

    const cooldownKey = buildCacheKey(XP_COOLDOWN_NAMESPACE, message.guildId, member.id);
    const onCooldown = await this.services.cache.get<boolean>(cooldownKey);
    if (onCooldown === true) {
      return;
    }
    await this.services.cache.set(cooldownKey, true, settings.messageCooldownSeconds * 1_000);

    const amount = pickExperienceAmount(settings);
    const result = await this.services.repositories.levels.addExperience(
      message.guildId,
      member.id,
      amount,
      calculateLevel,
      true,
    );
    if (result.record.level > result.previousLevel) {
      await this.handleLevelUp(member, settings, result.record.level, message);
    }
  }

  /** منح نقاط الدقائق الصوتية ومعالجة الارتقاء الناتج عنها. */
  public async grantVoiceExperience(member: GuildMember, minutes: number): Promise<void> {
    const settings = await this.getSettings(member.guild.id);
    if (!settings.enabled || settings.voiceXpPerMinute <= 0 || minutes <= 0) {
      return;
    }
    const amount = Math.round(
      (settings.voiceXpPerMinute * minutes * settings.multiplierPercent) / 100,
    );
    if (amount <= 0) {
      return;
    }
    const result = await this.services.repositories.levels.addExperience(
      member.guild.id,
      member.id,
      amount,
      calculateLevel,
      false,
    );
    await this.services.repositories.levels.addVoiceMinutes(member.guild.id, member.id, minutes);
    if (result.record.level > result.previousLevel) {
      await this.handleLevelUp(member, settings, result.record.level, null);
    }
  }

  /** معالجة الارتقاء: منح المكافآت ثم إرسال الإعلان. */
  private async handleLevelUp(
    member: GuildMember,
    settings: LevelSettings,
    level: number,
    message: Message<true> | null,
  ): Promise<void> {
    await this.applyRewards(member, settings, level);
    await this.announceLevelUp(member, settings, level, message);
  }

  /** منح رتب المكافآت المستحقّة مع خيار عدم التراكم. */
  public async applyRewards(
    member: GuildMember,
    settings: LevelSettings,
    level: number,
  ): Promise<void> {
    const rewards = await this.services.repositories.levels.listRewards(member.guild.id);
    if (rewards.length === 0) {
      return;
    }
    const earned = rewards.filter((reward) => reward.level <= level);
    if (earned.length === 0) {
      return;
    }
    const botMember = await member.guild.members.fetchMe();
    const assignable = (roleId: string): boolean => {
      const role = member.guild.roles.cache.get(roleId);
      return role !== undefined && botMember.roles.highest.comparePositionTo(role) > 0;
    };

    const highestEarned = earned.reduce((best, reward) =>
      reward.level > best.level ? reward : best,
    );
    const toAdd = settings.stackRewards
      ? earned.map((reward) => reward.roleId)
      : [highestEarned.roleId];
    const toRemove = settings.stackRewards
      ? []
      : rewards
          .filter((reward) => reward.roleId !== highestEarned.roleId)
          .map((reward) => reward.roleId);

    const addable = toAdd.filter((roleId) => assignable(roleId) && !member.roles.cache.has(roleId));
    const removable = toRemove.filter((roleId) => member.roles.cache.has(roleId));

    try {
      if (addable.length > 0) {
        await member.roles.add(addable, 'مكافأة بلوغ مستوى جديد');
      }
      if (removable.length > 0) {
        await member.roles.remove(removable, 'استبدال مكافأة المستوى السابق');
      }
    } catch (error) {
      this.services.logger.warn(
        { guildId: member.guild.id, userId: member.id, message: toError(error).message },
        'تعذّر تحديث رتب مكافآت المستويات',
      );
    }
  }

  /** إرسال إعلان الارتقاء حسب الوضع المضبوط. */
  private async announceLevelUp(
    member: GuildMember,
    settings: LevelSettings,
    level: number,
    message: Message<true> | null,
  ): Promise<void> {
    if (settings.announcementMode === 'DISABLED') {
      return;
    }
    const content = renderAnnouncement(settings.announcementTemplate, member, level);

    try {
      if (settings.announcementMode === 'DIRECT_MESSAGE') {
        await member.send({ content });
        return;
      }
      if (settings.announcementMode === 'CURRENT_CHANNEL' && message !== null) {
        await message.reply({ content, allowedMentions: { users: [member.id] } });
        return;
      }
      const channel = await this.resolveAnnouncementChannel(member.guild, settings);
      if (channel !== null) {
        await channel.send({ content, allowedMentions: { users: [member.id] } });
      }
    } catch (error) {
      this.services.logger.debug(
        { guildId: member.guild.id, userId: member.id, message: toError(error).message },
        'تعذّر إرسال إعلان الارتقاء',
      );
    }
  }

  /** جلب قناة الإعلان المخصّصة إن كانت صالحة للإرسال. */
  private async resolveAnnouncementChannel(
    guild: Guild,
    settings: LevelSettings,
  ): Promise<{
    send: (payload: { content: string; allowedMentions: { users: string[] } }) => Promise<unknown>;
  } | null> {
    if (settings.announcementChannelId === null) {
      return null;
    }
    const channel = await guild.channels.fetch(settings.announcementChannelId).catch(() => null);
    if (channel === null || channel.type !== ChannelType.GuildText) {
      return null;
    }
    return channel;
  }
}
