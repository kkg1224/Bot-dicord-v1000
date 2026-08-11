import type { FeatureModule } from '../../core/feature.js';
import { banCommand } from './commands/ban-command.js';
import { caseCommand } from './commands/case-command.js';
import { clearCommand } from './commands/clear-command.js';
import { kickCommand } from './commands/kick-command.js';
import { timeoutCommand } from './commands/timeout-command.js';
import { unbanCommand } from './commands/unban-command.js';
import { untimeoutCommand } from './commands/untimeout-command.js';
import { warnCommand } from './commands/warn-command.js';

/** ميزة الإشراف الأساسية. */
export const moderationFeature: FeatureModule = {
  key: 'moderation',
  displayName: 'نظام الإشراف',
  commands: [
    banCommand,
    unbanCommand,
    kickCommand,
    timeoutCommand,
    untimeoutCommand,
    warnCommand,
    clearCommand,
    caseCommand,
  ],
  listeners: [],
};
