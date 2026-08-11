import type { Guild as DiscordGuild } from 'discord.js';
import { buildCacheKey, CACHE_TTL, type CacheStore, type SupportedLocale } from '@nexus/core';
import type { GuildRepository } from '@nexus/database';

/**
 * خدمة سياق الخادم: تضمن وجود سجلّ الخادم في قاعدة البيانات
 * وتوفّر لغته مع تخزين مؤقت لتقليل الاستعلامات.
 */
export class GuildContextService {
  private static readonly CACHE_NAMESPACE = 'guild-locale';

  public constructor(
    private readonly guilds: GuildRepository,
    private readonly cache: CacheStore,
    private readonly defaultLocale: SupportedLocale,
  ) {}

  /** إنشاء/تحديث سجلّ الخادم عند الانضمام إليه أو عند الإقلاع. */
  public async ensureGuild(guild: DiscordGuild): Promise<void> {
    const record = await this.guilds.ensureGuild({
      id: guild.id,
      name: guild.name,
      iconHash: guild.icon,
    });
    await this.cache.set(
      buildCacheKey(GuildContextService.CACHE_NAMESPACE, guild.id),
      record.locale,
      CACHE_TTL.LONG,
    );
  }

  /** جلب لغة الخادم مع الرجوع إلى اللغة الافتراضية. */
  public async getLocale(guildId: string): Promise<SupportedLocale> {
    const key = buildCacheKey(GuildContextService.CACHE_NAMESPACE, guildId);
    const cached = await this.cache.get<SupportedLocale>(key);
    if (cached !== undefined) {
      return cached;
    }
    const guild = await this.guilds.findById(guildId);
    const locale: SupportedLocale = guild?.locale ?? this.defaultLocale;
    await this.cache.set(key, locale, CACHE_TTL.LONG);
    return locale;
  }

  /** إبطال الكاش بعد تغيير لغة الخادم. */
  public async invalidate(guildId: string): Promise<void> {
    await this.cache.delete(buildCacheKey(GuildContextService.CACHE_NAMESPACE, guildId));
  }
}
