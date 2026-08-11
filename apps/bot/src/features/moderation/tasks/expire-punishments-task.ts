import { toError } from '@nexus/core';
import type { ScheduledTask } from '../../../core/scheduler.js';

const BATCH_SIZE = 50;

/**
 * مهمة دورية لإنهاء العقوبات المؤقتة المنتهية:
 * ترفع الحظر المؤقّت وتعطّل الحالات التي انتهت مدّتها.
 */
export const expirePunishmentsTask: ScheduledTask = {
  key: 'expire-punishments',
  intervalMs: 60_000,

  async run(services, client): Promise<void> {
    const expired = await services.repositories.moderation.listExpiredActiveCases(BATCH_SIZE);
    for (const record of expired) {
      if (record.type === 'TEMP_BAN') {
        const guild = client.guilds.cache.get(record.guildId) ?? null;
        if (guild !== null) {
          await guild.bans
            .remove(record.targetUserId, 'انتهت مدة الحظر المؤقّت')
            .catch((error: unknown) => {
              services.logger.warn(
                { guildId: record.guildId, message: toError(error).message },
                'تعذّر رفع الحظر المؤقّت تلقائياً',
              );
            });
        }
      }
      await services.repositories.moderation.deactivateCase(record.id);
    }
    if (expired.length > 0) {
      services.logger.info({ count: expired.length }, 'تم إنهاء عقوبات مؤقتة منتهية');
    }
  },
};
