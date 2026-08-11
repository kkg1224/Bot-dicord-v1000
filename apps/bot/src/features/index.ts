import type { FeatureModule } from '../core/feature.js';
import type { ScheduledTask } from '../core/scheduler.js';
import { autoRoleFeature } from './autorole/index.js';
import { levelingFeature } from './leveling/index.js';
import { loggingFeature } from './logging/index.js';
import { moderationFeature } from './moderation/index.js';
import { expirePunishmentsTask } from './moderation/tasks/expire-punishments-task.js';
import { protectionFeature } from './protection/index.js';
import { releaseLockdownTask } from './protection/tasks/release-lockdown-task.js';
import { systemFeature } from './system/index.js';
import { purgeInactiveGuildsTask } from './system/tasks/purge-inactive-guilds-task.js';
import { ticketsFeature } from './tickets/index.js';
import { verificationFeature } from './verification/index.js';
import { verificationTimeoutTask } from './verification/tasks/verification-timeout-task.js';
import { welcomeFeature } from './welcome/index.js';

/** كل وحدات الميزات المفعّلة في البوت. */
export const FEATURES: readonly FeatureModule[] = [
  systemFeature,
  protectionFeature,
  welcomeFeature,
  autoRoleFeature,
  moderationFeature,
  levelingFeature,
  ticketsFeature,
  verificationFeature,
  loggingFeature,
];

/** كل المهام الدورية القادمة من الميزات. */
export const SCHEDULED_TASKS: readonly ScheduledTask[] = [
  expirePunishmentsTask,
  releaseLockdownTask,
  purgeInactiveGuildsTask,
  verificationTimeoutTask,
];
