import { buildCacheKey, type CacheStore } from '../cache/index.js';

export interface CooldownCheckResult {
  /** هل المستخدم ضمن فترة الانتظار؟ */
  readonly limited: boolean;
  /** الوقت المتبقّي بالمللي ثانية. */
  readonly remainingMs: number;
}

/**
 * مدير فترات الانتظار بين استخدامات الأوامر،
 * يعتمد على مخزن الكاش نفسه ليعمل عبر عدّة نسخ من البوت.
 */
export class CooldownManager {
  private static readonly NAMESPACE = 'cooldown';

  public constructor(private readonly cache: CacheStore) {}

  /** فحص فترة الانتظار وتسجيل الاستخدام عند السماح. */
  public async consume(
    scope: string,
    userId: string,
    cooldownMs: number,
  ): Promise<CooldownCheckResult> {
    if (cooldownMs <= 0) {
      return { limited: false, remainingMs: 0 };
    }
    const key = buildCacheKey(CooldownManager.NAMESPACE, scope, userId);
    const expiresAt = await this.cache.get<number>(key);
    const now = Date.now();
    if (expiresAt !== undefined && expiresAt > now) {
      return { limited: true, remainingMs: expiresAt - now };
    }
    await this.cache.set(key, now + cooldownMs, cooldownMs);
    return { limited: false, remainingMs: 0 };
  }

  /** إلغاء فترة الانتظار (يُستخدم عند فشل تنفيذ الأمر). */
  public async reset(scope: string, userId: string): Promise<void> {
    await this.cache.delete(buildCacheKey(CooldownManager.NAMESPACE, scope, userId));
  }
}
