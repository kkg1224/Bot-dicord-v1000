'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireManagedGuild } from '@/lib/authorization';
import { formField, runAction, type ActionState } from '@/lib/action-state';
import { getServices } from '@/lib/services';

const levelingSchema = z
  .object({
    guildId: z.string().regex(/^\d{17,20}$/u),
    enabled: formField.checkbox,
    minXpPerMessage: z.coerce.number().int().min(1, 'أقل نقاط لا تقل عن 1').max(500),
    maxXpPerMessage: z.coerce.number().int().min(1, 'أعلى نقاط لا تقل عن 1').max(500),
    messageCooldownSeconds: z.coerce.number().int().min(0).max(3_600),
    voiceXpPerMinute: z.coerce.number().int().min(0).max(100),
    multiplierPercent: z.coerce.number().int().min(1).max(500),
    announcementMode: z.enum([
      'DISABLED',
      'CURRENT_CHANNEL',
      'DEDICATED_CHANNEL',
      'DIRECT_MESSAGE',
    ]),
    announcementChannelId: formField.optionalSnowflake('قناة إعلان الترقية'),
    announcementTemplate: z.string().trim().min(1, 'نص الإعلان مطلوب').max(400),
    stackRewards: formField.checkbox,
    ignoredChannelIds: formField.snowflakeList('القنوات المستثناة', 50),
    ignoredRoleIds: formField.snowflakeList('الرتب المستثناة', 50),
  })
  .refine((value) => value.minXpPerMessage <= value.maxXpPerMessage, {
    message: 'أقل نقاط يجب ألّا تتجاوز أعلى نقاط',
    path: ['minXpPerMessage'],
  })
  .refine(
    (value) =>
      value.announcementMode !== 'DEDICATED_CHANNEL' || value.announcementChannelId !== null,
    {
      message: 'يجب تحديد قناة الإعلان عند اختيار «قناة مخصصة»',
      path: ['announcementChannelId'],
    },
  );

/** حفظ إعدادات نظام المستويات. */
export async function saveLevelSettings(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(levelingSchema, formData, async ({ guildId, ...settings }) => {
    await requireManagedGuild(guildId);
    await getServices().repositories.levels.updateSettings(guildId, settings);
    revalidatePath(`/dashboard/${guildId}/leveling`);
  });
}

const rewardSchema = z.object({
  guildId: z.string().regex(/^\d{17,20}$/u),
  level: z.coerce.number().int().min(1, 'المستوى لا يقل عن 1').max(500),
  roleId: z.string().regex(/^\d{17,20}$/u, 'معرّف الرتبة غير صالح'),
});

/** إضافة أو تحديث مكافأة رتبة لمستوى معيّن. */
export async function saveLevelReward(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(rewardSchema, formData, async ({ guildId, level, roleId }) => {
    await requireManagedGuild(guildId);
    await getServices().repositories.levels.upsertReward(guildId, level, roleId);
    revalidatePath(`/dashboard/${guildId}/leveling`);
  });
}

const removeRewardSchema = z.object({
  guildId: z.string().regex(/^\d{17,20}$/u),
  level: z.coerce.number().int().min(1).max(500),
});

/** إزالة مكافأة مستوى. */
export async function removeLevelReward(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(
    removeRewardSchema,
    formData,
    async ({ guildId, level }) => {
      await requireManagedGuild(guildId);
      await getServices().repositories.levels.removeReward(guildId, level);
      revalidatePath(`/dashboard/${guildId}/leveling`);
    },
    'تمت إزالة المكافأة.',
  );
}
