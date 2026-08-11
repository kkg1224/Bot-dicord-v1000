import type { FeatureModule } from '../../core/feature.js';
import { autoRoleCommand } from './commands/autorole-command.js';
import { memberJoinAutoRoleListener } from './listeners/member-join-autorole.js';

/** ميزة الرتب التلقائية. */
export const autoRoleFeature: FeatureModule = {
  key: 'autorole',
  displayName: 'نظام الرتب التلقائية',
  commands: [autoRoleCommand],
  listeners: [memberJoinAutoRoleListener],
};
