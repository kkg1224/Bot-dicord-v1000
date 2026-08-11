import type { FeatureModule } from '../../core/feature.js';
import { antiRaidCommand } from './commands/antiraid-command.js';
import { memberJoinProtectionListener } from './listeners/member-join-protection.js';

/** ميزة الحماية من الاجتياح. */
export const protectionFeature: FeatureModule = {
  key: 'protection',
  displayName: 'نظام الحماية',
  commands: [antiRaidCommand],
  listeners: [memberJoinProtectionListener],
};
