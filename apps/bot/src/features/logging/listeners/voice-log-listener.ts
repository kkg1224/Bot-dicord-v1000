import { EmbedBuilder } from 'discord.js';
import { toError } from '@nexus/core';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { EMBED_COLORS } from '../../../core/embeds.js';

/** سجل النشاط الصوتي: الدخول والمغادرة والانتقال. */
export const voiceLogListener = defineEventListener({
  event: 'voiceStateUpdate',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services, previousState, currentState): Promise<void> {
    const member = currentState.member ?? previousState.member;
    if (member === null || member.user.bot) {
      return;
    }
    if (previousState.channelId === currentState.channelId) {
      return;
    }

    try {
      const embed = new EmbedBuilder().setTimestamp(new Date());
      if (previousState.channelId === null) {
        embed
          .setColor(EMBED_COLORS.SUCCESS)
          .setTitle('دخول قناة صوتية')
          .setDescription(`${member.toString()} → <#${currentState.channelId ?? ''}>`);
      } else if (currentState.channelId === null) {
        embed
          .setColor(EMBED_COLORS.ERROR)
          .setTitle('مغادرة قناة صوتية')
          .setDescription(`${member.toString()} ← <#${previousState.channelId}>`);
      } else {
        embed
          .setColor(EMBED_COLORS.INFO)
          .setTitle('انتقال بين القنوات الصوتية')
          .setDescription(
            `${member.toString()}: <#${previousState.channelId}> → <#${currentState.channelId}>`,
          );
      }
      await services.auditLog.dispatch(member.guild, 'voice', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: member.guild.id, message: toError(error).message },
        'تعذّر تسجيل النشاط الصوتي',
      );
    }
  },
});
