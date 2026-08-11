import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { getRaidGuard } from '../services/raid-guard-registry.js';

/** فحص الحماية قبل أي معالجة أخرى لانضمام العضو. */
export const memberJoinProtectionListener = defineEventListener({
  event: 'guildMemberAdd',
  once: false,
  priority: EVENT_PRIORITY.PROTECTION,

  async handle(services, member) {
    await getRaidGuard(services).handleJoin(member);
  },
});
