import { MemoryCacheStore } from './memory-cache-store.js';
import { RedisCacheStore } from './redis-cache-store.js';
import type { CacheStore } from './cache-store.js';

export { buildCacheKey } from './cache-store.js';
export type { CacheStore } from './cache-store.js';
export { MemoryCacheStore } from './memory-cache-store.js';
export { RedisCacheStore } from './redis-cache-store.js';

/** مدد صلاحية موحّدة للكاش عبر المنصّة. */
export const CACHE_TTL = {
  QUICK: 30_000,
  SHORT: 60_000,
  MEDIUM: 5 * 60_000,
  LONG: 30 * 60_000,
} as const;

/**
 * إنشاء مخزن الكاش المناسب: Redis عند توفّر الرابط،
 * وإلّا كاش داخل الذاكرة كي تعمل بيئة التطوير دون بنية تحتية إضافية.
 */
export function createCacheStore(redisUrl?: string): CacheStore {
  if (redisUrl !== undefined && redisUrl.length > 0) {
    return new RedisCacheStore(redisUrl);
  }
  return new MemoryCacheStore();
}
