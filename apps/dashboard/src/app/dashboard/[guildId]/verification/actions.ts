'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireManagedGuild } from '@/lib/authorization';
import { formField, runAction, type ActionState } from '@/lib/action-state';
import { getServices } from '@/lib/services';

const verificationSchema = z
  .object({
    guildId: z.string().regex(/^\d{17,20}$/u),
    enabled: formField.checkbox,
    method: z.enum(['BUTTON', 'CAPTCHA']),
    verifiedRoleId: formField.optionalSnowflake('رتبة التحقّق'),
    unverifiedRoleId: formField.optionalSnowflake('رتبة غير المتحقّقين'),
    channelId: formField.optionalSnowflake('قناة التحقّق'),
    panelTitle: z.string().trim().min(1, 'عنوان اللوحة مطلوب').max(100),
    panelDescription: z.string().trim().min(1, 'وصف اللوحة مطلوب').max(1_000),
    timeoutMinutes: z.coerce
      .number()
      .int()
      .min(0, 'المهلة لا تقل عن 0')
      .max(10_080, 'المهلة لا تزيد عن أسبوع'),
    kickOnTimeout: formField.checkbox,
  })
  .refine((value) => !value.enabled || value.verifiedRoleId !== null, {
    message: 'يجب تحديد رتبة التحقّق قبل تفعيل النظام',
    path: ['verifiedRoleId'],
  })
  .refine((value) => !value.kickOnTimeout || value.timeoutMinutes > 0, {
    message: 'الطرد عند المهلة يتطلب مهلة أكبر من صفر',
    path: ['timeoutMinutes'],
  });

/** حفظ إعدادات نظام التحقّق. */
export async function saveVerificationSettings(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(verificationSchema, formData, async ({ guildId, ...settings }) => {
    await requireManagedGuild(guildId);
    await getServices().repositories.verification.updateSettings(guildId, settings);
    revalidatePath(`/dashboard/${guildId}/verification`);
  });
}
