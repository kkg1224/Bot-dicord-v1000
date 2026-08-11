import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { WelcomeService } from '../services/welcome-service.js';

/** إرسال رسالة الترحيب عند انضمام عضو جديد (بعد فحوص الحماية). */
export const memberJoinWelcomeListener = defineEventListener({
  event: 'guildMemberAdd',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, member) {
    if (await services.joinGate.isBlocked(member.guild.id, member.id)) {
      return;
    }
    const settings = await services.repositories.welcome.getWelcomeSettings(member.guild.id);
    if (!settings.enabled) {
      return;
    }
    const welcomeService = new WelcomeService(services);
    await welcomeService.sendWelcome(member, settings);
  },
});
