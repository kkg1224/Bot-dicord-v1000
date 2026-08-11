'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireManagedGuild } from '@/lib/authorization';
import { formField, runAction, type ActionState } from '@/lib/action-state';
import { getServices } from '@/lib/services';

const antiRaidSchema = z.object({
  guildId: z.string().regex(/^\d{17,20}$/u),
  enabled: formField.checkbox,
  joinThreshold: z.coerce
    .number()
    .int()
    .min(3, 'حد الانضمامات لا يقل عن 3')
    .max(50, 'حد الانضمامات لا يزيد عن 50'),
  intervalSeconds: z.coerce
    .number()
    .int()
    .min(5, 'النافذة الزمنية لا تقل عن 5 ثوانٍ')
    .max(300, 'النافذة الزمنية لا تزيد عن 300 ثانية'),
  action: z.enum(['ALERT_ONLY', 'TIMEOUT', 'KICK', 'BAN']),
  punishmentDurationMinutes: z.coerce
    .number()
    .int()
    .min(1, 'مدة العقوبة لا تقل عن دقيقة')
    .max(40_320, 'مدة العقوبة لا تزيد عن 28 يوماً'),
  minimumAccountAgeDays: z.coerce
    .number()
    .int()
    .min(0, 'عمر الحساب لا يقل عن 0')
    .max(365, 'عمر الحساب لا يزيد عن 365 يوماً'),
  alertChannelId: formField.optionalSnowflake('قناة التنبيهات'),
  lockdownEnabled: formField.checkbox,
});

/** حفظ إعدادات الحماية من الغارات. */
export async function saveAntiRaidSettings(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(antiRaidSchema, formData, async ({ guildId, ...settings }) => {
    await requireManagedGuild(guildId);
    await getServices().repositories.antiRaid.updateSettings(guildId, settings);
    revalidatePath(`/dashboard/${guildId}/protection`);
  });
}
