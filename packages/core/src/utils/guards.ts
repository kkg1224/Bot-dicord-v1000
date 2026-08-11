/** التحقق من كون النص معرّف ديسكورد صالحاً. */
const SNOWFLAKE_PATTERN = /^\d{17,20}$/u;

export function isSnowflake(value: string): boolean {
  return SNOWFLAKE_PATTERN.test(value);
}

/** تقصير النص مع إضافة علامة الحذف عند تجاوز الحد. */
export function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, Math.max(0, maxLength - 1))}…`;
}

/** تقسيم مصفوفة إلى دفعات بحجم ثابت (مفيد لتقليل نداءات الـ API). */
export function chunk<TItem>(items: readonly TItem[], size: number): TItem[][] {
  if (size <= 0) {
    throw new RangeError('حجم الدفعة يجب أن يكون أكبر من صفر');
  }
  const batches: TItem[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

/** انتظار مدة محدّدة بالمللي ثانية. */
export function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

/** ضمان تغطية كل الحالات في switch على الأنواع المُعدّدة. */
export function assertNever(value: never, message = 'حالة غير متوقّعة'): never {
  throw new Error(`${message}: ${JSON.stringify(value)}`);
}
