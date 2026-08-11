import { Events } from 'discord.js';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';

/** حفظ سجلّ انضمام العضو في قاعدة البيانات. */
export const memberJoinPersistenceListener = defineEventListener({
  event: Events.GuildMemberAdd,
  once: false,
  priority: EVENT_PRIORITY.PERSISTENCE,

  async handle(services, member) {
    await services.repositories.members.recordJoin(
      member.guild.id,
      member.id,
      member.user.username,
    );
  },
});

/** تحديث سجلّ العضو عند مغادرته. */
export const memberLeavePersistenceListener = defineEventListener({
  event: Events.GuildMemberRemove,
  once: false,
  priority: EVENT_PRIORITY.PERSISTENCE,

  async handle(services, member) {
    await services.repositories.members.recordLeave(member.guild.id, member.id);
  },
});
