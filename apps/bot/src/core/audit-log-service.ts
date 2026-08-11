import { ChannelType, type EmbedBuilder, type Guild } from 'discord.js';
import { buildCacheKey, CACHE_TTL, toError, type CacheStore, type Logger } from '@nexus/core';
import type { LogSettings, SettingsRepository } from '@nexus/database';

/** أنواع قنوات السجلات المدعومة. */
export type LogChannelKind = 'moderation' | 'protection' | 'member';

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
    }
  }
}
