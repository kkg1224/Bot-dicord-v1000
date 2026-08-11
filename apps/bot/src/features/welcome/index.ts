import type { FeatureModule } from '../../core/feature.js';
import { welcomeCommand } from './commands/welcome-command.js';
import { goodbyeCommand } from './commands/goodbye-command.js';
import { memberJoinWelcomeListener } from './listeners/member-join-welcome.js';
import { memberLeaveListener } from './listeners/member-leave.js';

/** ميزة الترحيب والمغادرة. */
export const welcomeFeature: FeatureModule = {
  key: 'welcome',
  displayName: 'نظام الترحيب والمغادرة',
  commands: [welcomeCommand, goodbyeCommand],
  listeners: [memberJoinWelcomeListener, memberLeaveListener],
};
