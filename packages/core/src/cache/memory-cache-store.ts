import type { CacheStore } from './cache-store.js';

interface CacheEntry {
  readonly value: unknown;
  readonly expiresAt: number;
}

export interface MemoryCacheOptions {
  /** الحد الأقصى لعدد المفاتيح قبل إخراج الأقدم (سياسة LRU مبسّطة). */
  readonly maxEntries: number;
  /** الفترة بين عمليات التنظيف الدورية بالمللي ثانية. */
  readonly cleanupIntervalMs: number;
}

const DEFAULT_OPTIONS: MemoryCacheOptions = {
  maxEntries: 10_000,
  cleanupIntervalMs: 60_000,
};

/** كاش داخل الذاكرة يُستخدم افتراضياً عند عدم توفّر Redis. */
export class MemoryCacheStore implements CacheStore {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly options: MemoryCacheOptions;
  private readonly cleanupTimer: NodeJS.Timeout;
  private readonly pendingFactories = new Map<string, Promise<unknown>>();

  public constructor(options: Partial<MemoryCacheOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.cleanupTimer = setInterval(() => {
      this.removeExpiredEntries();
    }, this.options.cleanupIntervalMs);
    // لا يمنع المؤقّت إنهاء العملية عند إغلاق التطبيق
    this.cleanupTimer.unref();
  }

  public get<TValue>(key: string): Promise<TValue | undefined> {
    const entry = this.entries.get(key);
    if (entry === undefined) {
      return Promise.resolve(undefined);
    }
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(key);
      return Promise.resolve(undefined);
    }
    // إعادة الإدراج لتحديث ترتيب الاستخدام (LRU)
    this.entries.delete(key);
    this.entries.set(key, entry);
    return Promise.resolve(entry.value as TValue);
  }

  public set<TValue>(key: string, value: TValue, ttlMs: number): Promise<void> {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: Date.now() + ttlMs });
    this.enforceCapacity();
    return Promise.resolve();
  }

  public delete(key: string): Promise<void> {
    this.entries.delete(key);
    return Promise.resolve();
  }

  public deleteByPrefix(prefix: string): Promise<void> {
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) {
        this.entries.delete(key);
      }
    }
    return Promise.resolve();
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
    // منع تنفيذ نفس الحساب أكثر من مرّة بالتوازي (Cache Stampede)
    const pending = this.pendingFactories.get(key);
    if (pending !== undefined) {
      return (await pending) as TValue;
    }
    const promise = factory()
      .then(async (value) => {
        await this.set(key, value, ttlMs);
        return value;
      })
      .finally(() => {
        this.pendingFactories.delete(key);
      });
    this.pendingFactories.set(key, promise);
    return promise;
  }

  public dispose(): Promise<void> {
    clearInterval(this.cleanupTimer);
    this.entries.clear();
    this.pendingFactories.clear();
    return Promise.resolve();
  }

  private removeExpiredEntries(): void {
    const now = Date.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) {
        this.entries.delete(key);
      }
    }
  }

  private enforceCapacity(): void {
    while (this.entries.size > this.options.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey === undefined) {
        return;
      }
      this.entries.delete(oldestKey);
    }
  }
}
