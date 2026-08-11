/**
 * واجهة موحّدة للتخزين المؤقت تسمح بتبديل المزوّد
 * (ذاكرة داخلية أو Redis) دون تغيير الكود المستهلك.
 */
export interface CacheStore {
  /** جلب قيمة مخزّنة أو undefined عند عدم وجودها/انتهاء صلاحيتها. */
  get<TValue>(key: string): Promise<TValue | undefined>;
  /** تخزين قيمة مع مدة صلاحية بالمللي ثانية. */
  set<TValue>(key: string, value: TValue, ttlMs: number): Promise<void>;
  /** حذف مفتاح واحد. */
  delete(key: string): Promise<void>;
  /** حذف كل المفاتيح التي تبدأ ببادئة معيّنة. */
  deleteByPrefix(prefix: string): Promise<void>;
  /** جلب القيمة من الكاش أو حسابها وتخزينها عند غيابها. */
  getOrSet<TValue>(key: string, ttlMs: number, factory: () => Promise<TValue>): Promise<TValue>;
  /** إغلاق الاتصال وتحرير الموارد. */
  dispose(): Promise<void>;
}

/** بناء مفتاح كاش موحّد الشكل لتفادي التصادم بين الوحدات. */
export function buildCacheKey(namespace: string, ...parts: readonly (string | number)[]): string {
  return [namespace, ...parts.map(String)].join(':');
}
