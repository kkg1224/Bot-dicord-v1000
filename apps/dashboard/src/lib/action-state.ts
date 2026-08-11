import { unstable_rethrow } from 'next/navigation';
import { z } from 'zod';
import { toError } from '@nexus/core';
import { getServices } from './services';
import type { ActionState } from './action-state-types';

export type { ActionState } from './action-state-types';
export { IDLE_ACTION_STATE } from './action-state-types';

/** تحويل أخطاء التحقق إلى رسالة عربية واحدة مفهومة. */
function describeValidationError(error: z.ZodError): string {
  return error.issues.map((issue) => issue.message).join(' — ');
}

/**
 * تغليف منطق إجراء الخادم: تحقق من المدخلات، ثم تنفيذ، ثم رسالة نتيجة موحّدة.
 * يمنع تسريب تفاصيل الأخطاء التقنية إلى المتصفح.
 */
export async function runAction<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  formData: FormData,
  handler: (input: z.infer<TSchema>) => Promise<void>,
  successMessage = 'تم حفظ التغييرات بنجاح.',
): Promise<ActionState> {
  const parsed = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { status: 'error', message: describeValidationError(parsed.error) };
  }
  try {
    await handler(parsed.data);
    return { status: 'success', message: successMessage };
  } catch (error) {
    // أخطاء التحكّم في Next.js (إعادة التوجيه و404) ليست أعطالاً؛ يجب تمريرها كما هي.
    unstable_rethrow(error);
    getServices().logger.error({ message: toError(error).message }, 'فشل تنفيذ إجراء لوحة التحكم');
    return { status: 'error', message: 'تعذّر حفظ التغييرات، حاول مرة أخرى.' };
  }
}

/** محوّلات مشتركة للحقول القادمة من النماذج. */
export const formField = {
  /** خانة اختيار: تُرسل القيمة "on" عند التفعيل فقط. */
  checkbox: z
    .union([z.literal('on'), z.literal('')])
    .optional()
    .transform((value) => value === 'on'),
  /** نص اختياري يتحوّل إلى null عند تركه فارغاً. */
  optionalText: (maxLength: number, label: string) =>
    z
      .string()
      .max(maxLength, `${label}: الحد الأقصى ${maxLength} حرفاً`)
      .transform((value) => (value.trim().length === 0 ? null : value.trim())),
  /** معرّف ديسكورد اختياري. */
  optionalSnowflake: (label: string) =>
    z
      .string()
      .transform((value) => value.trim())
      .refine(
        (value) => value.length === 0 || /^\d{17,20}$/u.test(value),
        `${label}: معرّف ديسكورد غير صالح`,
      )
      .transform((value) => (value.length === 0 ? null : value)),
  /** قائمة معرّفات ديسكورد مفصولة بفواصل. */
  snowflakeList: (label: string, maxItems: number) =>
    z
      .string()
      .transform((value) =>
        value
          .split(',')
          .map((entry) => entry.trim())
          .filter((entry) => entry.length > 0),
      )
      .refine((values) => values.length <= maxItems, `${label}: الحد الأقصى ${maxItems} معرّفاً`)
      .refine(
        (values) => values.every((value) => /^\d{17,20}$/u.test(value)),
        `${label}: أحد المعرّفات غير صالح`,
      ),
} as const;
