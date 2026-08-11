import { SlashCommandBuilder } from 'discord.js';
import { isSnowflake, ValidationError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';
import { ModerationService } from '../services/moderation-service.js';

const builder = new SlashCommandBuilder()
  .setName('unban')
  .setDescription('رفع الحظر عن مستخدم')
  .addStringOption((option) =>
    option.setName('user_id').setDescription('معرّف المستخدم (ID)').setRequired(true),
  )
  .addStringOption((option) => option.setName('reason').setDescription('سبب رفع الحظر'));

/** أمر رفع الحظر. */
export const unbanCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['BanMembers'],
  requiredBotPermissions: ['BanMembers'],
  staffRole: 'MODERATOR',
  ephemeralReply: false,

  async execute(context: CommandContext): Promise<void> {
    const userId = context.interaction.options.getString('user_id', true).trim();
    if (!isSnowflake(userId)) {
      throw new ValidationError('معرّف المستخدم غير صالح', {
        userMessage: 'معرّف المستخدم غير صالح؛ يجب أن يكون رقماً من 17 إلى 20 خانة.',
      });
    }
    const reason =
      context.interaction.options.getString('reason') ??
      context.translator.translate('common.value.noReason');

    const ban = await context.interaction.guild.bans.fetch(userId).catch(() => null);
    if (ban === null) {
      throw new ValidationError('المستخدم غير محظور', {
        userMessage: context.translator.translate('moderation.unban.notBanned'),
      });
    }

    await context.interaction.guild.bans.remove(
      userId,
      `${reason} — بواسطة ${context.interaction.user.tag}`,
    );

    const moderationService = new ModerationService(context.services);
    await moderationService.record(
      {
        guild: context.interaction.guild,
        type: 'UNBAN',
        target: ban.user,
        moderator: context.interaction.user,
        reason,
        notifyTarget: false,
        targetMember: null,
      },
      context.translator,
    );

    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('moderation.unban.success', {
            user: `${ban.user.tag}`,
          }),
        ),
      ],
    });
  },
};
