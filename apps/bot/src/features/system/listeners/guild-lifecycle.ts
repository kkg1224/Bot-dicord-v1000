import { Events } from 'discord.js';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';

/** تسجيل الخادم عند إضافة البوت إليه. */
export const guildCreateListener = defineEventListener({
  event: Events.GuildCreate,
  once: false,
  priority: EVENT_PRIORITY.PERSISTENCE,

  async handle(services, guild) {
    await services.guildContext.ensureGuild(guild);
    services.logger.info({ guildId: guild.id, name: guild.name }, 'تمت إضافة البوت إلى خادم جديد');
  },
});

/** تعليم الخادم كغير نشط عند إخراج البوت منه. */
export const guildDeleteListener = defineEventListener({
  event: Events.GuildDelete,
  once: false,
  priority: EVENT_PRIORITY.PERSISTENCE,

  async handle(services, guild) {
    await services.repositories.guilds.markRemoved(guild.id);
    await services.guildContext.invalidate(guild.id);
    await services.permissions.invalidateGuild(guild.id);
    services.logger.info({ guildId: guild.id }, 'تم إخراج البوت من الخادم');
  },
});
