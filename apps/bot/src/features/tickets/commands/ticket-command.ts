import { ChannelType, SlashCommandBuilder, type TextChannel } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { getTicketService } from '../services/ticket-service-registry.js';

const MAX_OPEN_PER_USER = 10;
const RECENT_LIMIT = 10;
const MAX_TEXT_LENGTH = 400;

const builder = new SlashCommandBuilder()
  .setName('ticket')
  .setDescription('إدارة نظام التذاكر')
  .addSubcommand((subcommand) =>
    subcommand
      .setName('setup')
      .setDescription('ضبط إعدادات نظام التذاكر')
      .addBooleanOption((option) => option.setName('enabled').setDescription('تفعيل النظام'))
      .addChannelOption((option) =>
        option
          .setName('category')
          .setDescription('تصنيف قنوات التذاكر')
          .addChannelTypes(ChannelType.GuildCategory),
      )
      .addRoleOption((option) => option.setName('support').setDescription('رتبة فريق الدعم'))
      .addChannelOption((option) =>
        option
          .setName('transcripts')
          .setDescription('قناة حفظ النسخ النصية')
          .addChannelTypes(ChannelType.GuildText),
      )
      .addIntegerOption((option) =>
        option
          .setName('max')
          .setDescription('أقصى تذاكر مفتوحة للعضو')
          .setMinValue(1)
          .setMaxValue(MAX_OPEN_PER_USER),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('panel')
      .setDescription('نشر لوحة فتح التذاكر')
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('قناة نشر اللوحة')
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('title').setDescription('عنوان اللوحة').setMaxLength(MAX_TEXT_LENGTH),
      )
      .addStringOption((option) =>
        option.setName('description').setDescription('وصف اللوحة').setMaxLength(MAX_TEXT_LENGTH),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('stats').setDescription('إحصائيات التذاكر في الخادم'),
  )
  .addSubcommand((subcommand) => subcommand.setName('list').setDescription('آخر التذاكر المسجّلة'));

/** أمر إدارة نظام التذاكر. */
export const ticketCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['ManageChannels'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const subcommand = context.interaction.options.getSubcommand(true);
    const repository = context.services.repositories.tickets;

    switch (subcommand) {
      case 'setup': {
        const current = await repository.getSettings(context.guildId);
        const category = context.interaction.options.getChannel('category');
        const enabled = context.interaction.options.getBoolean('enabled') ?? current.enabled;
        const categoryId = category === null ? current.categoryId : category.id;
        if (enabled && categoryId === null) {
          throw new ValidationError('تصنيف التذاكر غير محدّد', {
            userMessage: context.translator.translate('ticket.settings.categoryMissing'),
          });
        }
        const supportRole = context.interaction.options.getRole('support');
        const transcripts = context.interaction.options.getChannel('transcripts');
        await repository.updateSettings(context.guildId, {
          enabled,
          categoryId,
          supportRoleId: supportRole === null ? current.supportRoleId : supportRole.id,
          transcriptChannelId: transcripts === null ? current.transcriptChannelId : transcripts.id,
          maxOpenPerUser: context.interaction.options.getInteger('max') ?? current.maxOpenPerUser,
        });
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed('SUCCESS', context.translator.translate('ticket.settings.updated')),
          ],
        });
        return;
      }
      case 'panel': {
        const channel = context.interaction.options.getChannel('channel', true);
        const resolved = await context.interaction.guild.channels.fetch(channel.id);
        if (resolved === null || resolved.type !== ChannelType.GuildText) {
          throw new ValidationError('قناة غير صالحة', {
            userMessage: 'اختر قناة نصية صالحة لنشر اللوحة.',
          });
        }
        const title = context.interaction.options.getString('title');
        const description = context.interaction.options.getString('description');
        const settings = await repository.updateSettings(context.guildId, {
          ...(title === null ? {} : { panelTitle: title }),
          ...(description === null ? {} : { panelDescription: description }),
        });
        const panel = getTicketService(context.services).buildPanel(settings);
        await (resolved as TextChannel).send({
          embeds: [panel.embed],
          components: [panel.row],
        });
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'SUCCESS',
              context.translator.translate('ticket.panel.sent', {
                channel: `<#${resolved.id}>`,
              }),
            ),
          ],
        });
        return;
      }
      case 'stats': {
        const statistics = await repository.getStatistics(context.guildId);
        await context.interaction.editReply({
          embeds: [
            buildInfoEmbed(
              context.translator.translate('ticket.statistics.title'),
              `مفتوحة: ${statistics.open}\nمستلَمة: ${statistics.claimed}\nمغلقة: ${statistics.closed}`,
            ),
          ],
        });
        return;
      }
      case 'list': {
        const tickets = await repository.listRecent(context.guildId, RECENT_LIMIT);
        const description =
          tickets.length === 0
            ? 'لا توجد تذاكر مسجّلة بعد.'
            : tickets
                .map(
                  (ticket) =>
                    `#${ticket.number} — <@${ticket.ownerId}> — ${ticket.status} — <t:${Math.floor(ticket.createdAt.getTime() / 1_000)}:R>`,
                )
                .join('\n');
        await context.interaction.editReply({
          embeds: [buildInfoEmbed('آخر التذاكر', description)],
          allowedMentions: { parse: [] },
        });
        return;
      }
      default:
        throw new ValidationError(`أمر فرعي غير معروف: ${subcommand}`);
    }
  },
};
