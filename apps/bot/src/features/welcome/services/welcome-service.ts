import {
  AttachmentBuilder,
  ChannelType,
  EmbedBuilder,
  type Guild,
  type GuildMember,
  type TextChannel,
} from 'discord.js';
import { toError } from '@nexus/core';
import type { LeaveSettings, WelcomeSettings } from '@nexus/database';
import { parseHexColor } from '../../../core/embeds.js';
import type { ServiceContainer } from '../../../core/container.js';
import { applyPlaceholders } from '../../../shared/placeholders.js';
import { renderWelcomeCard } from './welcome-card.js';

/** جلب قناة نصية صالحة للإرسال أو null. */
async function resolveTextChannel(
  guild: Guild,
  channelId: string | null,
): Promise<TextChannel | null> {
  if (channelId === null) {
    return null;
  }
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (channel === null || channel.type !== ChannelType.GuildText) {
    return null;
  }
  return channel;
}

/** خدمة الترحيب والمغادرة: تبني الرسائل وترسلها حسب الإعدادات. */
export class WelcomeService {
  public constructor(private readonly services: ServiceContainer) {}

  /** إرسال ترحيب لعضو جديد (تُستخدم أيضاً في الأمر التجريبي). */
  public async sendWelcome(member: GuildMember, settings: WelcomeSettings): Promise<boolean> {
    if (!settings.enabled) {
      return false;
    }
    const channel = await resolveTextChannel(member.guild, settings.channelId);
    if (channel === null) {
      return false;
    }

    const context = {
      member,
      guild: member.guild,
      memberCount: member.guild.memberCount,
    };
    const content = applyPlaceholders(settings.messageContent, context);
    const files: AttachmentBuilder[] = [];

    if (settings.cardEnabled) {
      const card = await this.tryRenderCard(member, settings);
      if (card !== null) {
        files.push(new AttachmentBuilder(card, { name: 'welcome-card.png' }));
      }
    }

    if (settings.useEmbed) {
      const embed = new EmbedBuilder()
        .setColor(parseHexColor(settings.embedColor))
        .setTitle(applyPlaceholders(settings.embedTitle, context))
        .setDescription(applyPlaceholders(settings.embedDescription, context))
        .setThumbnail(member.user.displayAvatarURL({ size: 256, extension: 'png' }))
        .setTimestamp(new Date());
      if (files.length > 0) {
        embed.setImage('attachment://welcome-card.png');
      }
      await channel.send({ content, embeds: [embed], files });
    } else {
      await channel.send({ content, files });
    }

    if (settings.dmEnabled) {
      await member
        .send({ content: applyPlaceholders(settings.dmMessage, context) })
        .catch(() => undefined);
    }
    return true;
  }

  /** إرسال رسالة مغادرة. */
  public async sendLeave(member: GuildMember, settings: LeaveSettings): Promise<boolean> {
    if (!settings.enabled) {
      return false;
    }
    const channel = await resolveTextChannel(member.guild, settings.channelId);
    if (channel === null) {
      return false;
    }
    const content = applyPlaceholders(settings.messageContent, {
      member,
      guild: member.guild,
      memberCount: member.guild.memberCount,
    });

    if (settings.useEmbed) {
      const embed = new EmbedBuilder()
        .setColor(parseHexColor(settings.embedColor))
        .setDescription(content)
        .setTimestamp(new Date());
      await channel.send({ embeds: [embed] });
      return true;
    }
    await channel.send({ content });
    return true;
  }

  /**
   * توليد البطاقة مع احتواء الأخطاء:
   * فشل توليد الصورة يجب ألّا يمنع إرسال رسالة الترحيب.
   */
  private async tryRenderCard(
    member: GuildMember,
    settings: WelcomeSettings,
  ): Promise<Buffer | null> {
    try {
      return await renderWelcomeCard({
        displayName: member.displayName,
        guildName: member.guild.name,
        memberPosition: member.guild.memberCount,
        avatarUrl: member.user.displayAvatarURL({ size: 256, extension: 'png' }),
        backgroundUrl: settings.cardBackgroundUrl,
      });
    } catch (error) {
      this.services.logger.warn(
        { guildId: member.guild.id, message: toError(error).message },
        'تعذّر توليد بطاقة الترحيب؛ سيتم الإرسال بدونها',
      );
      return null;
    }
  }
}
