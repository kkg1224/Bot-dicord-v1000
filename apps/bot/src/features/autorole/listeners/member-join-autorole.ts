import { sleep, toError } from '@nexus/core';
import type { AutoRole } from '@nexus/database';
import type { GuildMember } from 'discord.js';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';

/** هل تنطبق الرتبة على هذا العضو حسب الفئة المستهدفة؟ */
function matchesTarget(entry: AutoRole, member: GuildMember): boolean {
  switch (entry.target) {
    case 'ALL':
      return true;
    case 'BOTS':
      return member.user.bot;
    case 'HUMANS':
      return !member.user.bot;
  }
}

/** منح الرتب التلقائية عند انضمام عضو جديد. */
export const memberJoinAutoRoleListener = defineEventListener({
  event: 'guildMemberAdd',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, member) {
    if (await services.joinGate.isBlocked(member.guild.id, member.id)) {
      return;
    }
    const entries = await services.repositories.autoRoles.list(member.guild.id);
    const applicable = entries.filter((entry) => matchesTarget(entry, member));
    if (applicable.length === 0) {
      return;
    }

    // منح الرتب بلا تأخير دفعة واحدة لتقليل نداءات واجهة ديسكورد
    const immediate = applicable.filter((entry) => entry.delaySeconds === 0);
    const delayed = applicable.filter((entry) => entry.delaySeconds > 0);

    if (immediate.length > 0) {
      await member.roles
        .add(
          immediate.map((entry) => entry.roleId),
          'منح الرتب التلقائية عند الانضمام',
        )
        .catch((error: unknown) => {
          services.logger.warn(
            { guildId: member.guild.id, userId: member.id, message: toError(error).message },
            'تعذّر منح الرتب التلقائية',
          );
        });
    }

    for (const entry of delayed) {
      await sleep(entry.delaySeconds * 1_000);
      const stillPresent = await member.guild.members.fetch(member.id).catch(() => null);
      if (stillPresent === null) {
        return;
      }
      await stillPresent.roles
        .add(entry.roleId, 'منح رتبة تلقائية مؤجّلة')
        .catch((error: unknown) => {
          services.logger.warn(
            { guildId: member.guild.id, roleId: entry.roleId, message: toError(error).message },
            'تعذّر منح الرتبة التلقائية المؤجّلة',
          );
        });
    }
  },
});
