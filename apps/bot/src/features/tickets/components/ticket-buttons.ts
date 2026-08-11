import {
  ActionRowBuilder,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  type TextChannel,
} from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { ButtonHandler, ModalHandler } from '../../../core/component.js';
import { buildCustomId } from '../../../core/component.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import {
  TICKET_CLAIM_PREFIX,
  TICKET_CLOSE_MODAL_PREFIX,
  TICKET_CLOSE_PREFIX,
  TICKET_OPEN_PREFIX,
} from '../services/ticket-service.js';
import { getTicketService } from '../services/ticket-service-registry.js';

/** أقصى طول لسبب الإغلاق. */
const MAX_REASON_LENGTH = 300;
/** مهلة حذف قناة التذكرة المعروضة للمستخدم بالثواني. */
const CLOSE_DELAY_SECONDS = 5;

/** زر فتح تذكرة جديدة من اللوحة العامة. */
export const ticketOpenButton: ButtonHandler = {
  customIdPrefix: TICKET_OPEN_PREFIX,
  requiredUserPermissions: [],
  ephemeralReply: true,
  deferReply: true,

  async handle(context): Promise<void> {
    const service = getTicketService(context.services);
    const settings = await service.getSettings(context.guildId);
    const ticket = await service.openTicket(context.interaction.member, settings);
    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('ticket.created', { channel: `<#${ticket.channelId}>` }),
        ),
      ],
    });
  },
};

/** زر استلام التذكرة من قِبل فريق الدعم. */
export const ticketClaimButton: ButtonHandler = {
  customIdPrefix: TICKET_CLAIM_PREFIX,
  requiredUserPermissions: ['ManageMessages'],
  staffRole: 'SUPPORT_AGENT',
  ephemeralReply: false,
  deferReply: true,

  async handle(context): Promise<void> {
    const [ticketId] = context.segments;
    const repository = context.services.repositories.tickets;
    const ticket = await repository.findByChannel(context.interaction.channelId);
    if (ticket === null || ticketId === undefined || ticket.id !== ticketId) {
      throw new ValidationError('التذكرة غير موجودة', {
        userMessage: context.translator.translate('ticket.notTicketChannel'),
      });
    }
    if (ticket.claimedById !== null) {
      await context.interaction.editReply({
        embeds: [
          buildStatusEmbed(
            'WARNING',
            context.translator.translate('ticket.alreadyClaimed', {
              user: `<@${ticket.claimedById}>`,
            }),
          ),
        ],
        allowedMentions: { parse: [] },
      });
      return;
    }

    await repository.claim(ticket.id, context.interaction.user.id);
    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('ticket.claimed', {
            user: context.interaction.user.toString(),
          }),
        ),
      ],
      allowedMentions: { parse: [] },
    });
  },
};

/** زر إغلاق التذكرة: يفتح نافذة إدخال سبب الإغلاق. */
export const ticketCloseButton: ButtonHandler = {
  customIdPrefix: TICKET_CLOSE_PREFIX,
  requiredUserPermissions: [],
  ephemeralReply: true,
  deferReply: false,

  async handle(context): Promise<void> {
    const [ticketId] = context.segments;
    const ticket = await context.services.repositories.tickets.findByChannel(
      context.interaction.channelId,
    );
    if (ticket === null || ticketId === undefined || ticket.id !== ticketId) {
      throw new ValidationError('التذكرة غير موجودة', {
        userMessage: context.translator.translate('ticket.notTicketChannel'),
      });
    }

    const modal = new ModalBuilder()
      .setCustomId(buildCustomId(TICKET_CLOSE_MODAL_PREFIX, ticket.id))
      .setTitle('إغلاق التذكرة')
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('reason')
            .setLabel('سبب الإغلاق')
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(MAX_REASON_LENGTH)
            .setRequired(false),
        ),
      );
    await context.interaction.showModal(modal);
  },
};

/** نافذة تأكيد إغلاق التذكرة مع السبب. */
export const ticketCloseModal: ModalHandler = {
  customIdPrefix: TICKET_CLOSE_MODAL_PREFIX,
  requiredUserPermissions: [],
  ephemeralReply: false,
  deferReply: true,

  async handle(context): Promise<void> {
    const [ticketId] = context.segments;
    const channel = context.interaction.channel;
    if (channel === null || channel.type !== ChannelType.GuildText) {
      throw new ValidationError('قناة غير صالحة', {
        userMessage: context.translator.translate('ticket.notTicketChannel'),
      });
    }
    const ticket = await context.services.repositories.tickets.findByChannel(channel.id);
    if (ticket === null || ticketId === undefined || ticket.id !== ticketId) {
      throw new ValidationError('التذكرة غير موجودة', {
        userMessage: context.translator.translate('ticket.notTicketChannel'),
      });
    }

    const reason = context.interaction.fields.getTextInputValue('reason').trim();
    const closed = await getTicketService(context.services).closeTicket(
      context.interaction.guild,
      channel as TextChannel,
      ticket,
      context.interaction.user.id,
      reason.length === 0 ? 'بدون سبب' : reason,
    );

    await context.interaction.editReply({
      embeds: [
        buildInfoEmbed(
          context.translator.translate('ticket.closed', { number: String(closed.number) }),
          context.translator.translate('ticket.closing', {
            seconds: String(CLOSE_DELAY_SECONDS),
          }),
        ),
      ],
    });
  },
};
