import { toError } from '@nexus/core';
import type { ScheduledTask } from '../../../core/scheduler.js';

/** أقصى عدد أعضاء يُفحصون في كل خادم لكل دورة. */
const MEMBER_SCAN_LIMIT = 200;

/**
 * مهمة دورية تطرد الأعضاء الذين لم يُكملوا التحقّق خلال المهلة المحدّدة،
 * وتعمل فقط في الخوادم التي فعّلت الطرد عند انتهاء المهلة.
 */
export const verificationTimeoutTask: ScheduledTask = {
  key: 'verification-timeout',
  intervalMs: 5 * 60_000,

  async run(services, client): Promise<void> {
    const guildsSettings = await services.repositories.verification.listGuildsWithTimeout();
    for (const settings of guildsSettings) {
      const guild = client.guilds.cache.get(settings.guildId);
      if (guild === undefined) {
        continue;
      }
      const deadlineMs = settings.timeoutMinutes * 60_000;

      try {
        const members = await guild.members.list({ limit: MEMBER_SCAN_LIMIT });
        for (const member of members.values()) {
          if (member.user.bot || member.joinedTimestamp === null) {
            continue;
          }
          if (Date.now() - member.joinedTimestamp < deadlineMs) {
            continue;
          }
          if (settings.verifiedRoleId !== null && member.roles.cache.has(settings.verifiedRoleId)) {
            continue;
          }
          const verified = await services.repositories.verification.isVerified(guild.id, member.id);
          if (verified || !member.kickable) {
            continue;
          }
          await member.kick('لم يُكمل التحقّق خلال المهلة المحدّدة');
        }
      } catch (error) {
        services.logger.warn(
          { guildId: settings.guildId, message: toError(error).message },
          'تعذّر تنفيذ مهمة مهلة التحقّق',
        );
      }
    }
  },
};
