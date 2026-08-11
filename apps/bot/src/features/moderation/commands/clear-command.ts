import { ChannelType, SlashCommandBuilder } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';
import { ModerationService } from '../services/moderation-service.js';

const MIN_MESSAGES = 1;
const MAX_MESSAGES = 100;
/** ديسكورد يمنع الحذف الجماعي للرسائل الأقدم من 14 يوماً. */
const BULK_DELETE_MAX_AGE_MS = 14 * 86_400_000;

const builder = new SlashCommandBuilder()
  .setName('clear')
  .setDescription('حذف عدد من الرسائل الأخيرة في القناة')
  .addIntegerOption((option) =>
    option
      .setName('count')
      .setDescription('عدد الرسائل (1-100)')
      .setMinValue(MIN_MESSAGES)
      .setMaxValue(MAX_MESSAGES)
      .setRequired(true),
  )
  .addUserOption((option) => option.setName('user').setDescription('حذف رسائل هذا العضو فقط'));

/** أمر حذف الرسائل. */
export const clearCommand: SlashCommand = {
  builder,
  cooldownMs: 5_000,
  requiredUserPermissions: ['ManageMessages'],
  requiredBotPermissions: ['ManageMessages', 'ReadMessageHistory'],
  staffRole: 'MODERATOR',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const channel = context.interaction.channel;
    if (channel === null || channel.type !== ChannelType.GuildText) {
      throw new ValidationError('نوع القناة غير مدعوم', {
        userMessage: 'هذا الأمر متاح في القنوات النصية فقط.',
      });
    }

    const count = context.interaction.options.getInteger('count', true);
    const targetUser = context.interaction.options.getUser('user');
    const threshold = Date.now() - BULK_DELETE_MAX_AGE_MS;

    const fetched = await channel.messages.fetch({ limit: MAX_MESSAGES });
    const deletable = fetched
      .filter((message) => message.createdTimestamp > threshold)
      .filter((message) => targetUser === null || message.author.id === targetUser.id)
      .first(count);

    if (deletable.length === 0) {
      await context.interaction.editReply({
        embeds: [
          buildStatusEmbed('WARNING', context.translator.translate('moderation.clear.none')),
        ],
      });
      return;
    }

    const deleted = await channel.bulkDelete(deletable, true);

    const moderationService = new ModerationService(context.services);
    await moderationService.record(
      {
        guild: context.interaction.guild,
        type: 'CLEAR',
        target: targetUser ?? context.interaction.user,
        moderator: context.interaction.user,
        reason: `حذف ${deleted.size} رسالة في <#${channel.id}>`,
        notifyTarget: false,
        targetMember: null,
      },
      context.translator,
    );

    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('moderation.clear.success', { count: deleted.size }),
        ),
      ],
    });
  },
};
