import { buildCacheKey, toError } from '@nexus/core';
import type { GuildMember, VoiceState } from 'discord.js';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { getLevelService } from '../services/level-service-registry.js';

/** بادئة مفاتيح جلسات الصوت المفتوحة. */
const VOICE_SESSION_NAMESPACE = 'leveling:voice-session';
/** أقصى مدة تُحتسب لجلسة صوتية واحدة (12 ساعة) لمنع القيم الشاذّة. */
const MAX_SESSION_MINUTES = 12 * 60;
/** مدة تخزين بداية الجلسة في الكاش. */
const SESSION_TTL_MS = 24 * 60 * 60 * 1_000;

/** هل الحالة الصوتية محتسبة؟ يُستثنى الكتم الذاتي وقناة انتظار الخمول. */
function isCountedState(state: VoiceState): boolean {
  if (state.channelId === null) {
    return false;
  }
  if (state.guild.afkChannelId !== null && state.channelId === state.guild.afkChannelId) {
    return false;
  }
  return !state.selfDeaf && !state.deaf;
}

/** احتساب نقاط الخبرة الصوتية عند دخول/مغادرة القنوات الصوتية. */
export const voiceExperienceListener = defineEventListener({
  event: 'voiceStateUpdate',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, previousState, currentState) {
    const member: GuildMember | null = currentState.member ?? previousState.member;
    if (member === null || member.user.bot) {
      return;
    }
    const key = buildCacheKey(VOICE_SESSION_NAMESPACE, member.guild.id, member.id);

    try {
      if (isCountedState(currentState)) {
        const existing = await services.cache.get<number>(key);
        if (existing === undefined) {
          await services.cache.set(key, Date.now(), SESSION_TTL_MS);
        }
        return;
      }

      const startedAt = await services.cache.get<number>(key);
      if (startedAt === undefined) {
        return;
      }
      await services.cache.delete(key);
      const minutes = Math.min(MAX_SESSION_MINUTES, Math.floor((Date.now() - startedAt) / 60_000));
      if (minutes <= 0) {
        return;
      }
      await getLevelService(services).grantVoiceExperience(member, minutes);
    } catch (error) {
      services.logger.warn(
        { guildId: member.guild.id, userId: member.id, message: toError(error).message },
        'تعذّر احتساب نقاط الخبرة الصوتية',
      );
    }
  },
});
