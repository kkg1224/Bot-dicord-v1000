import type { ScheduledTask } from '../../../core/scheduler.js';
import { getRaidGuard } from '../services/raid-guard-registry.js';

/** مهمة دورية لإنهاء أوضاع الطوارئ التي انتهت مدّتها. */
export const releaseLockdownTask: ScheduledTask = {
  key: 'release-lockdown',
  intervalMs: 60_000,

  async run(services, client): Promise<void> {
    const guard = getRaidGuard(services);
    for (const guild of client.guilds.cache.values()) {
      await guard.releaseLockdownIfExpired(guild);
    }
  },
};
