import { buildCacheKey, type CacheStore } from '@nexus/core';

/**
 * بوّابة الانضمام: تسمح لنظام الحماية بإيقاف بقية معالجات الانضمام
 * (الترحيب والرتب التلقائية) للأعضاء الذين عُوقبوا أو رُفضوا.
 */
export class JoinGateService {
  private static readonly NAMESPACE = 'join-gate';
  private static readonly BLOCK_TTL_MS = 60_000;

  public constructor(private readonly cache: CacheStore) {}

  /** تعليم العضو كمحجوب فلا تُرسل له رسالة ترحيب ولا رتب تلقائية. */
  public async block(guildId: string, userId: string): Promise<void> {
    await this.cache.set(
      buildCacheKey(JoinGateService.NAMESPACE, guildId, userId),
      true,
      JoinGateService.BLOCK_TTL_MS,
    );
  }

  public async isBlocked(guildId: string, userId: string): Promise<boolean> {
    const value = await this.cache.get<boolean>(
      buildCacheKey(JoinGateService.NAMESPACE, guildId, userId),
    );
    return value === true;
  }
}
