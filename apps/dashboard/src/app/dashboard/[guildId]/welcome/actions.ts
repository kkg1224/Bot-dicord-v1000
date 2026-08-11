'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireManagedGuild } from '@/lib/authorization';
import { formField, runAction, type ActionState } from '@/lib/action-state';
import { getServices } from '@/lib/services';

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/iu;

const welcomeSchema = z.object({
  guildId: z.string().regex(/^\d{17,20}$/u),
  enabled: formField.checkbox,
  channelId: formField.optionalSnowflake('قناة الترحيب'),
  messageContent: z.string().min(1, 'نص الترحيب مطلوب').max(1800, 'نص الترحيب طويل جداً'),
  useEmbed: formField.checkbox,
  embedTitle: z.string().min(1, 'عنوان الرسالة مطلوب').max(256),
  embedDescription: z.string().min(1, 'وصف الرسالة مطلوب').max(1800),
  embedColor: z.string().regex(HEX_COLOR_PATTERN, 'اللون يجب أن يكون بصيغة #RRGGBB'),
  cardEnabled: formField.checkbox,
  cardBackgroundUrl: formField.optionalText(500, 'رابط خلفية البطاقة'),
  dmEnabled: formField.checkbox,
  dmMessage: z.string().min(1, 'رسالة الخاص مطلوبة').max(1800),
});

const leaveSchema = z.object({
  guildId: z.string().regex(/^\d{17,20}$/u),
  enabled: formField.checkbox,
  channelId: formField.optionalSnowflake('قناة المغادرة'),
  messageContent: z.string().min(1, 'نص المغادرة مطلوب').max(1800),
  useEmbed: formField.checkbox,
  embedColor: z.string().regex(HEX_COLOR_PATTERN, 'اللون يجب أن يكون بصيغة #RRGGBB'),
});

/** حفظ إعدادات رسائل الترحيب. */
export async function saveWelcomeSettings(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(welcomeSchema, formData, async ({ guildId, ...settings }) => {
    await requireManagedGuild(guildId);
    await getServices().repositories.welcome.updateWelcomeSettings(guildId, settings);
    revalidatePath(`/dashboard/${guildId}/welcome`);
  });
}

/** حفظ إعدادات رسائل المغادرة. */
export async function saveLeaveSettings(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(leaveSchema, formData, async ({ guildId, ...settings }) => {
    await requireManagedGuild(guildId);
    await getServices().repositories.welcome.updateLeaveSettings(guildId, settings);
    revalidatePath(`/dashboard/${guildId}/welcome`);
  });
}
