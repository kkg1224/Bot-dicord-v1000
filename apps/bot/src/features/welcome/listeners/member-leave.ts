import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { WelcomeService } from '../services/welcome-service.js';

/** إرسال رسالة المغادرة عند خروج عضو. */
export const memberLeaveListener = defineEventListener({
  event: 'guildMemberRemove',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, member) {
    if (member.partial) {
      return;
    }
    const settings = await services.repositories.welcome.getLeaveSettings(member.guild.id);
    if (!settings.enabled) {
      return;
    }
    const welcomeService = new WelcomeService(services);
    await welcomeService.sendLeave(member, settings);
  },
});
