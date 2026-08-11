import { Redis } from 'ioredis';
import { ExternalServiceError } from '../errors/index.js';
import type { CacheStore } from './cache-store.js';

/** كاش موزّع يعتمد على Redis للبيئات الإنتاجية ومتعدّدة النسخ. */
export class RedisCacheStore implements CacheStore {
  private readonly client: Redis;

  public constructor(connectionUrl: string) {
    this.client = new Redis(connectionUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    });
  }

  public async get<TValue>(key: string): Promise<TValue | undefined> {
    const raw = await this.run(() => this.client.get(key));
    if (raw === null) {
      return undefined;
    }
    return JSON.parse(raw) as TValue;
  }

  public async set<TValue>(key: string, value: TValue, ttlMs: number): Promise<void> {
    await this.run(() => this.client.set(key, JSON.stringify(value), 'PX', ttlMs));
  }

  public async delete(key: string): Promise<void> {
    await this.run(() => this.client.del(key));
  }

  public async deleteByPrefix(prefix: string): Promise<void> {
    // استخدام SCAN بدل KEYS لتفادي حجب الخادم عند وجود مفاتيح كثيرة
    let cursor = '0';
    do {
      const [nextCursor, keys] = await this.run(() =>
        this.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 250),
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await this.run(() => this.client.del(...keys));
      }
    } while (cursor !== '0');
  }

  public async getOrSet<TValue>(
    key: string,
    ttlMs: number,
    factory: () => Promise<TValue>,
  ): Promise<TValue> {
    const cached = await this.get<TValue>(key);
    if (cached !== undefined) {
      return cached;
    }
    const value = await factory();
    await this.set(key, value, ttlMs);
    return value;
  }

  public async dispose(): Promise<void> {
    await this.client.quit();
  }

  /** تغليف نداءات Redis بخطأ موحّد يسهّل معالجته مركزياً. */
  private async run<TResult>(operation: () => Promise<TResult>): Promise<TResult> {
    try {
      return await operation();
    } catch (error) {
      throw new ExternalServiceError('فشل الاتصال بخادم Redis', { cause: error });
    }
  }
}
