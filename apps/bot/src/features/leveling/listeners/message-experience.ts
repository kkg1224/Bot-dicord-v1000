import { toError } from '@nexus/core';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { getLevelService } from '../services/level-service-registry.js';

/** منح نقاط الخبرة عند كتابة رسالة داخل خادم. */
export const messageExperienceListener = defineEventListener({
  event: 'messageCreate',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, message) {
    if (!message.inGuild() || message.author.bot || message.system) {
      return;
    }
    try {
      await getLevelService(services).grantMessageExperience(message);
    } catch (error) {
      services.logger.warn(
        { guildId: message.guildId, userId: message.author.id, message: toError(error).message },
        'تعذّر منح نقاط الخبرة للرسالة',
      );
    }
  },
});
