import { ActivityType, Events } from 'discord.js';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';

/** تهيئة البوت بعد الاتصال: مزامنة الخوادم وضبط الحالة. */
export const clientReadyListener = defineEventListener({
  event: Events.ClientReady,
  once: true,
  priority: EVENT_PRIORITY.PERSISTENCE,

  async handle(services, client) {
    client.user.setPresence({
      status: 'online',
      activities: [{ name: 'حماية الخادم | /help', type: ActivityType.Watching }],
    });

    for (const guild of client.guilds.cache.values()) {
      await services.guildContext.ensureGuild(guild);
    }
    services.logger.info(
      { botTag: client.user.tag, guilds: client.guilds.cache.size },
      'تم تشغيل البوت والاتصال بديسكورد',
    );
  },
});
