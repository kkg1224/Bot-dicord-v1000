import type { FeatureModule } from '../../core/feature.js';
import { helpCommand } from './commands/help-command.js';
import { languageCommand } from './commands/language-command.js';
import { logsCommand } from './commands/logs-command.js';
import { pingCommand } from './commands/ping-command.js';
import { staffRoleCommand } from './commands/staff-role-command.js';
import { statsCommand } from './commands/stats-command.js';
import { clientReadyListener } from './listeners/client-ready.js';
import { guildCreateListener, guildDeleteListener } from './listeners/guild-lifecycle.js';
import {
  memberJoinPersistenceListener,
  memberLeavePersistenceListener,
} from './listeners/member-persistence.js';

/** ميزة النظام: الأوامر العامة وأحداث دورة حياة الخادم. */
export const systemFeature: FeatureModule = {
  key: 'system',
  displayName: 'نظام التشغيل العام',
  commands: [
    pingCommand,
    statsCommand,
    helpCommand,
    languageCommand,
    logsCommand,
    staffRoleCommand,
  ],
  listeners: [
    clientReadyListener,
    guildCreateListener,
    guildDeleteListener,
    memberJoinPersistenceListener,
    memberLeavePersistenceListener,
  ],
};
