import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
  type OverwriteResolvable,
  type TextChannel,
} from 'discord.js';
import { toError, ValidationError } from '@nexus/core';
import type { Ticket, TicketSettings } from '@nexus/database';
import type { ServiceContainer } from '../../../core/container.js';
import { buildCustomId } from '../../../core/component.js';
import { buildInfoEmbed, EMBED_COLORS } from '../../../core/embeds.js';

/** بادئات معرّفات مكوّنات نظام التذاكر. */
export const TICKET_OPEN_PREFIX = 'ticket-open';
export const TICKET_CLAIM_PREFIX = 'ticket-claim';
export const TICKET_CLOSE_PREFIX = 'ticket-close';
export const TICKET_CLOSE_MODAL_PREFIX = 'ticket-close-modal';

/** أقصى عدد رسائل تُدرج في النسخة النصية. */
const TRANSCRIPT_MESSAGE_LIMIT = 200;
/** مهلة حذف قناة التذكرة بعد الإغلاق. */
const CHANNEL_DELETE_DELAY_MS = 5_000;

/** خدمة نظام التذاكر: إنشاء القنوات والاستلام والإغلاق والنسخ النصية. */
export class TicketService {
  public constructor(private readonly services: ServiceContainer) {}

  public async getSettings(guildId: string): Promise<TicketSettings> {
    return this.services.repositories.tickets.getSettings(guildId);
  }

  /** بناء لوحة فتح التذاكر المنشورة في قناة عامة. */
  public buildPanel(settings: TicketSettings): {
    readonly embed: EmbedBuilder;
    readonly row: ActionRowBuilder<ButtonBuilder>;
  } {
    const embed = new EmbedBuilder()
      .setColor(EMBED_COLORS.INFO)
      .setTitle(settings.panelTitle)
      .setDescription(settings.panelDescription);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(buildCustomId(TICKET_OPEN_PREFIX))
        .setLabel(settings.panelButtonLabel)
        .setStyle(ButtonStyle.Primary)
        .setEmoji('🎫'),
    );
    return { embed, row };
  }

  /**
   * فتح تذكرة جديدة: يتحقّق من الحد الأقصى، ينشئ قناة خاصة،
   * ثم يسجّل التذكرة برقم متسلسل داخل معاملة.
   */
  public async openTicket(member: GuildMember, settings: TicketSettings): Promise<Ticket> {
    if (!settings.enabled) {
      throw new ValidationError('نظام التذاكر معطّل', {
        userMessage: 'نظام التذاكر غير مُفعّل في هذا الخادم.',
      });
    }
    if (settings.categoryId === null) {
      throw new ValidationError('تصنيف التذاكر غير محدّد', {
        userMessage: 'لم يُحدَّد تصنيف قنوات التذاكر بعد، راجع إدارة الخادم.',
      });
    }

    const repository = this.services.repositories.tickets;
    const openCount = await repository.countOpenForUser(member.guild.id, member.id);
    if (openCount >= settings.maxOpenPerUser) {
      throw new ValidationError('تجاوز حد التذاكر المفتوحة', {
        userMessage: `لديك ${openCount} تذكرة مفتوحة بالفعل، أغلقها قبل فتح تذكرة جديدة.`,
      });
    }

    const category = await member.guild.channels.fetch(settings.categoryId).catch(() => null);
    if (category === null || category.type !== ChannelType.GuildCategory) {
      throw new ValidationError('تصنيف التذاكر غير موجود', {
        userMessage: 'تصنيف قنوات التذاكر غير موجود، راجع إدارة الخادم.',
      });
    }

    const channel = await member.guild.channels.create({
      name: `ticket-${member.user.username}`.toLowerCase().slice(0, 90),
      type: ChannelType.GuildText,
      parent: category.id,
      permissionOverwrites: TicketService.buildOverwrites(member, settings),
      reason: `فتح تذكرة دعم للعضو ${member.user.tag}`,
    });

    const ticket = await repository.create({
      guildId: member.guild.id,
      channelId: channel.id,
      ownerId: member.id,
      ownerTag: member.user.tag,
      subject: 'بلا عنوان',
    });
    await channel.setName(`ticket-${ticket.number}`).catch(() => undefined);

    const welcome = settings.welcomeMessage.replaceAll('{user}', member.toString());
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(buildCustomId(TICKET_CLAIM_PREFIX, ticket.id))
        .setLabel('استلام')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('🙋'),
      new ButtonBuilder()
        .setCustomId(buildCustomId(TICKET_CLOSE_PREFIX, ticket.id))
        .setLabel('إغلاق')
        .setStyle(ButtonStyle.Danger)
        .setEmoji('🔒'),
    );
    await channel.send({
      ...(settings.supportRoleId === null ? {} : { content: `<@&${settings.supportRoleId}>` }),
      embeds: [buildInfoEmbed(`تذكرة رقم ${ticket.number}`, welcome)],
      components: [row],
      allowedMentions: { roles: settings.supportRoleId === null ? [] : [settings.supportRoleId] },
    });

    return ticket;
  }

  /** إغلاق التذكرة: حفظ النسخة النصية ثم حذف القناة بعد مهلة قصيرة. */
  public async closeTicket(
    guild: Guild,
    channel: TextChannel,
    ticket: Ticket,
    staffId: string,
    reason: string,
  ): Promise<Ticket> {
    const closed = await this.services.repositories.tickets.close(ticket.id, staffId, reason);
    const settings = await this.getSettings(guild.id);
    await this.saveTranscript(guild, channel, closed, settings, reason);

    setTimeout(() => {
      channel.delete(`إغلاق التذكرة رقم ${closed.number}`).catch((error: unknown) => {
        this.services.logger.warn(
          { guildId: guild.id, ticketId: closed.id, message: toError(error).message },
          'تعذّر حذف قناة التذكرة بعد الإغلاق',
        );
      });
    }, CHANNEL_DELETE_DELAY_MS);

    return closed;
  }

  /** حفظ نسخة نصية من محادثة التذكرة في القناة المخصّصة. */
  private async saveTranscript(
    guild: Guild,
    channel: TextChannel,
    ticket: Ticket,
    settings: TicketSettings,
    reason: string,
  ): Promise<void> {
    if (settings.transcriptChannelId === null) {
      return;
    }
    try {
      const target = await guild.channels.fetch(settings.transcriptChannelId);
      if (target === null || target.type !== ChannelType.GuildText) {
        return;
      }
      const messages = await channel.messages.fetch({ limit: TRANSCRIPT_MESSAGE_LIMIT });
      const lines = [...messages.values()]
        .reverse()
        .map(
          (message) =>
            `[${message.createdAt.toISOString()}] ${message.author.tag}: ${message.content}`,
        );
      const file = new AttachmentBuilder(Buffer.from(lines.join('\n'), 'utf8'), {
        name: `ticket-${ticket.number}.txt`,
      });
      await target.send({
        embeds: [
          buildInfoEmbed(
            `نسخة نصية للتذكرة رقم ${ticket.number}`,
            `صاحب التذكرة: <@${ticket.ownerId}>\nسبب الإغلاق: ${reason}`,
          ),
        ],
        files: [file],
        allowedMentions: { parse: [] },
      });
    } catch (error) {
      // فشل حفظ النسخة لا يجب أن يمنع إغلاق التذكرة
      this.services.logger.warn(
        { guildId: guild.id, ticketId: ticket.id, message: toError(error).message },
        'تعذّر حفظ النسخة النصية للتذكرة',
      );
    }
  }

  /** صلاحيات قناة التذكرة: مغلقة على الجميع عدا صاحبها وفريق الدعم والبوت. */
  private static buildOverwrites(
    member: GuildMember,
    settings: TicketSettings,
  ): OverwriteResolvable[] {
    const overwrites: OverwriteResolvable[] = [
      { id: member.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: member.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      },
      {
        id: member.client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages,
        ],
      },
    ];
    if (settings.supportRoleId !== null) {
      overwrites.push({
        id: settings.supportRoleId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      });
    }
    return overwrites;
  }
}
