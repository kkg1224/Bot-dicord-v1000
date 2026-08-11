import { SlashCommandBuilder } from 'discord.js';
import { NotFoundError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed } from '../../../core/embeds.js';
import { ACTION_LABELS_AR } from '../services/moderation-service.js';

const builder = new SlashCommandBuilder()
  .setName('case')
  .setDescription('عرض تفاصيل حالة إشرافية برقمها')
  .addIntegerOption((option) =>
    option.setName('number').setDescription('رقم الحالة').setMinValue(1).setRequired(true),
  );

/** أمر عرض تفاصيل حالة إشرافية. */
export const caseCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ModerateMembers'],
  requiredBotPermissions: ['SendMessages'],
  staffRole: 'MODERATOR',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const caseNumber = context.interaction.options.getInteger('number', true);
    const record = await context.services.repositories.moderation.findByCaseNumber(
      context.guildId,
      caseNumber,
    );
    if (record === null) {
      throw new NotFoundError('الحالة غير موجودة', {
        userMessage: context.translator.translate('moderation.case.notFound'),
      });
    }

    const embed = buildInfoEmbed(
      `${context.translator.translate('common.label.case')} #${record.caseNumber}`,
    ).addFields(
      { name: 'النوع', value: ACTION_LABELS_AR[record.type], inline: true },
      {
        name: context.translator.translate('common.label.member'),
        value: `<@${record.targetUserId}>`,
        inline: true,
      },
      {
        name: context.translator.translate('common.label.moderator'),
        value: `<@${record.moderatorId}>`,
        inline: true,
      },
      {
        name: context.translator.translate('common.label.status'),
        value: record.active
          ? context.translator.translate('common.value.enabled')
          : context.translator.translate('common.value.disabled'),
        inline: true,
      },
      {
        name: 'التاريخ',
        value: `<t:${Math.floor(record.createdAt.getTime() / 1000)}:F>`,
        inline: true,
      },
      { name: context.translator.translate('common.label.reason'), value: record.reason },
    );

    await context.interaction.editReply({ embeds: [embed] });
  },
};
