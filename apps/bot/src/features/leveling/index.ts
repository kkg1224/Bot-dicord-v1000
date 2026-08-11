import type { FeatureModule } from '../../core/feature.js';
import { leaderboardCommand } from './commands/leaderboard-command.js';
import { levelsCommand } from './commands/levels-command.js';
import { rankCommand } from './commands/rank-command.js';
import { messageExperienceListener } from './listeners/message-experience.js';
import { voiceExperienceListener } from './listeners/voice-experience.js';

/** ميزة نظام المستويات والنقاط. */
export const levelingFeature: FeatureModule = {
  key: 'leveling',
  displayName: 'نظام المستويات',
  commands: [rankCommand, leaderboardCommand, levelsCommand],
  listeners: [messageExperienceListener, voiceExperienceListener],
};
