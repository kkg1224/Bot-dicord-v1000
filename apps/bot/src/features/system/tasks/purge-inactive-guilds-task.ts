import type { ScheduledTask } from '../../../core/scheduler.js';

/** مهلة السماح قبل حذف بيانات خادم أُخرج منه البوت. */
const GRACE_PERIOD_DAYS = 30;
const DAY_MS = 86_400_000;

/** مهمة يومية لحذف بيانات الخوادم غير النشطة بعد مهلة السماح. */
export const purgeInactiveGuildsTask: ScheduledTask = {
  key: 'purge-inactive-guilds',
  intervalMs: DAY_MS,

  async run(services): Promise<void> {
    const purged = await services.repositories.guilds.purgeInactiveGuilds(GRACE_PERIOD_DAYS);
    if (purged > 0) {
      services.logger.info({ purged }, 'تم حذف بيانات خوادم غير نشطة');
    }
  },
};
