import { SlashCommandBuilder } from 'discord.js';
import { parseDuration, ValidationError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';
import { assertCanModerate } from '../../../shared/discord-utils.js';
import { ModerationService } from '../services/moderation-service.js';

const MAX_DELETE_DAYS = 7;

const builder = new SlashCommandBuilder()
  .setName('ban')
  .setDescription('حظر عضو من الخادم')
  .addUserOption((option) =>
    option.setName('user').setDescription('العضو المستهدف').setRequired(true),
  )
  .addStringOption((option) => option.setName('reason').setDescription('سبب الحظر'))
  .addStringOption((option) =>
    option
      .setName('duration')
      .setDescription('مدة الحظر المؤقّت مثل 7d (اتركه فارغاً للحظر الدائم)'),
  )
  .addIntegerOption((option) =>
    option
      .setName('delete_days')
      .setDescription('حذف رسائل العضو خلال آخر (0-7) أيام')
      .setMinValue(0)
      .setMaxValue(MAX_DELETE_DAYS),
  );

/** أمر حظر عضو (دائم أو مؤقّت). */
export const banCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['BanMembers'],
  requiredBotPermissions: ['BanMembers'],
  staffRole: 'MODERATOR',
  ephemeralReply: false,

  async execute(context: CommandContext): Promise<void> {
    const targetUser = context.interaction.options.getUser('user', true);
    const reason =
      context.interaction.options.getString('reason') ??
      context.translator.translate('common.value.noReason');
    const durationText = context.interaction.options.getString('duration');
    const durationMs = durationText === null ? undefined : parseDuration(durationText);
    const deleteDays = context.interaction.options.getInteger('delete_days') ?? 0;

    const targetMember = await context.interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (targetMember !== null) {
      assertCanModerate(context.interaction.member, targetMember);
    }

    const existingBan = await context.interaction.guild.bans.fetch(targetUser.id).catch(() => null);
    if (existingBan !== null) {
      throw new ValidationError('العضو محظور مسبقاً', {
        userMessage: 'هذا المستخدم محظور بالفعل في الخادم.',
      });
    }

    const moderationService = new ModerationService(context.services);
    const moderationCase = await moderationService.record(
      {
        guild: context.interaction.guild,
        type: durationMs === undefined ? 'BAN' : 'TEMP_BAN',
        target: targetUser,
        moderator: context.interaction.user,
        reason,
        notifyTarget: true,
        targetMember,
        ...(durationMs === undefined ? {} : { durationMs }),
      },
      context.translator,
    );

    await context.interaction.guild.bans.create(targetUser.id, {
      reason: `${reason} — بواسطة ${context.interaction.user.tag}`,
      deleteMessageSeconds: deleteDays * 86_400,
    });

    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('moderation.ban.success', {
            user: `<@${targetUser.id}>`,
            caseNumber: moderationCase.caseNumber,
          }),
        ),
      ],
    });
  },
};
