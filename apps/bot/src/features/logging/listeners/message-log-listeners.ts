import { EmbedBuilder, type Message, type PartialMessage } from 'discord.js';
import { toError } from '@nexus/core';
import { defineEventListener, EVENT_PRIORITY } from '../../../core/event.js';
import { EMBED_COLORS } from '../../../core/embeds.js';
import type { ServiceContainer } from '../../../core/container.js';

/** أقصى طول لمقتطف نص الرسالة داخل السجلّ. */
const CONTENT_LIMIT = 900;

/** اقتصاص نص طويل مع الإشارة إلى الاقتطاع. */
function truncate(value: string): string {
  return value.length <= CONTENT_LIMIT ? value : `${value.slice(0, CONTENT_LIMIT)}…`;
}

/** هل يُتجاهل هذا الحدث؟ (رسائل البوتات والرسائل خارج الخوادم) */
function isIgnored(message: Message | PartialMessage): boolean {
  return message.guild === null || message.author?.bot === true;
}

/** نص المحتوى المعروض مع مراعاة وضع «بلا محتوى». */
function describeContent(value: string, contentFree: boolean): string {
  if (contentFree) {
    return '«وضع بلا محتوى مُفعّل، لم يُحفَظ نص الرسالة».';
  }
  return value.length === 0 ? '«بلا نص»' : truncate(value);
}

/** سجل حذف الرسائل. */
export const messageDeleteLogListener = defineEventListener({
  event: 'messageDelete',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services: ServiceContainer, message): Promise<void> {
    if (isIgnored(message) || message.guild === null) {
      return;
    }
    try {
      const settings = await services.auditLog.resolveSettings(message.guild.id);
      const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS.ERROR)
        .setTitle('حذف رسالة')
        .setDescription(describeContent(message.content ?? '', settings.contentFreeMode))
        .addFields(
          { name: 'القناة', value: `<#${message.channelId}>`, inline: true },
          {
            name: 'الكاتب',
            value: message.author === null ? 'غير معروف' : `<@${message.author.id}>`,
            inline: true,
          },
        )
        .setTimestamp(new Date());
      await services.auditLog.dispatch(message.guild, 'message', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: message.guild.id, message: toError(error).message },
        'تعذّر تسجيل حذف الرسالة',
      );
    }
  },
});

/** سجل تعديل الرسائل. */
export const messageUpdateLogListener = defineEventListener({
  event: 'messageUpdate',
  once: false,
  priority: EVENT_PRIORITY.FEATURE,

  async handle(services: ServiceContainer, oldMessage, newMessage): Promise<void> {
    if (isIgnored(newMessage) || newMessage.guild === null) {
      return;
    }
    if ((oldMessage.content ?? '') === (newMessage.content ?? '')) {
      return;
    }
    try {
      const settings = await services.auditLog.resolveSettings(newMessage.guild.id);
      const embed = new EmbedBuilder()
        .setColor(EMBED_COLORS.WARNING)
        .setTitle('تعديل رسالة')
        .addFields(
          { name: 'القناة', value: `<#${newMessage.channelId}>`, inline: true },
          {
            name: 'الكاتب',
            value: newMessage.author === null ? 'غير معروف' : `<@${newMessage.author.id}>`,
            inline: true,
          },
          {
            name: 'قبل',
            value: describeContent(oldMessage.content ?? '', settings.contentFreeMode),
          },
          {
            name: 'بعد',
            value: describeContent(newMessage.content ?? '', settings.contentFreeMode),
          },
        )
        .setTimestamp(new Date());
      await services.auditLog.dispatch(newMessage.guild, 'message', embed);
    } catch (error) {
      services.logger.warn(
        { guildId: newMessage.guild.id, message: toError(error).message },
        'تعذّر تسجيل تعديل الرسالة',
      );
    }
  },
});
