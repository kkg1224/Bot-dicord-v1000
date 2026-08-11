'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireManagedGuild } from '@/lib/authorization';
import { runAction, type ActionState } from '@/lib/action-state';
import { getServices } from '@/lib/services';

/** الحد الأقصى لعدد الرتب التلقائية لكل خادم. */
const MAX_AUTO_ROLES = 10;

const addSchema = z.object({
  guildId: z.string().regex(/^\d{17,20}$/u),
  roleId: z.string().regex(/^\d{17,20}$/u, 'معرّف الرتبة غير صالح'),
  target: z.enum(['ALL', 'HUMANS', 'BOTS']),
  delaySeconds: z.coerce
    .number()
    .int('التأخير يجب أن يكون رقماً صحيحاً')
    .min(0, 'التأخير لا يقل عن 0')
    .max(3600, 'التأخير لا يزيد عن 3600 ثانية'),
});

const removeSchema = z.object({
  guildId: z.string().regex(/^\d{17,20}$/u),
  roleId: z.string().regex(/^\d{17,20}$/u, 'معرّف الرتبة غير صالح'),
});

/** إضافة رتبة تلقائية أو تحديث إعداداتها. */
export async function addAutoRole(_state: ActionState, formData: FormData): Promise<ActionState> {
  return runAction(
    addSchema,
    formData,
    async ({ guildId, roleId, target, delaySeconds }) => {
      await requireManagedGuild(guildId);
      const { autoRoles } = getServices().repositories;
      const existing = await autoRoles.list(guildId);
      const isNew = !existing.some((entry) => entry.roleId === roleId);
      if (isNew && existing.length >= MAX_AUTO_ROLES) {
        throw new Error(`تم بلوغ الحد الأقصى (${MAX_AUTO_ROLES}) للرتب التلقائية`);
      }
      await autoRoles.upsert({ guildId, roleId, target, delaySeconds });
      revalidatePath(`/dashboard/${guildId}/autorole`);
    },
    'تم حفظ الرتبة التلقائية.',
  );
}

/** إزالة رتبة تلقائية. */
export async function removeAutoRole(
  _state: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return runAction(
    removeSchema,
    formData,
    async ({ guildId, roleId }) => {
      await requireManagedGuild(guildId);
      await getServices().repositories.autoRoles.remove(guildId, roleId);
      revalidatePath(`/dashboard/${guildId}/autorole`);
    },
    'تمت إزالة الرتبة التلقائية.',
  );
}
