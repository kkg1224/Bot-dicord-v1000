'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireManagedGuild } from '@/lib/authorization';
import { formField, runAction, type ActionState } from '@/lib/action-state';
import { getServices } from '@/lib/services';

const ticketsSchema = z
  .object({
    guildId: z.string().regex(/^\d{17,20}$/u),
    enabled: formField.checkbox,
    categoryId: formField.optionalSnowflake('تصنيف القنوات'),
    supportRoleId: formField.optionalSnowflake('رتبة الدعم'),
    transcriptChannelId: formField.optionalSnowflake('قناة النسخ النصية'),
    maxOpenPerUser: z.coerce
      .number()
      .int()
      .min(1, 'أقل حد تذكرة واحدة')
      .max(10, 'أقصى حد 10 تذاكر'),
    panelTitle: z.string().trim().min(1, 'عنوان اللوحة مطلوب').max(100),
    panelDescription: z.string().trim().min(1, 'وصف اللوحة مطلوب').max(1_000),
    panelButtonLabel: z.string().trim().min(1, 'نص الزر مطلوب').max(80),
    welcomeMessage: z.string().trim().min(1, 'رسالة الترحيب مطلوبة').max(1_000),
  })
  .refine((value) => !value.enabled || value.categoryId !== null, {
    message: 'يجب تحديد تصنيف القنوات قبل تفعيل نظام التذاكر',
    path: ['categoryId'],
  });

/** حفظ إعدادات نظام التذاكر. */
export async function saveTicketSettings(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(ticketsSchema, formData, async ({ guildId, ...settings }) => {
    await requireManagedGuild(guildId);
    await getServices().repositories.tickets.updateSettings(guildId, settings);
    revalidatePath(`/dashboard/${guildId}/tickets`);
  });
}
