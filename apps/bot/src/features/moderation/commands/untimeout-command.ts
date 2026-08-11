import { SlashCommandBuilder } from 'discord.js';
import { NotFoundError, ValidationError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';
import { ModerationService } from '../services/moderation-service.js';

const builder = new SlashCommandBuilder()
  .setName('untimeout')
  .setDescription('رفع الإسكات عن عضو')
  .addUserOption((option) =>
    option.setName('user').setDescription('العضو المستهدف').setRequired(true),
  )
  .addStringOption((option) => option.setName('reason').setDescription('سبب رفع الإسكات'));

/** أمر رفع الإسكات. */
export const untimeoutCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ModerateMembers'],
  requiredBotPermissions: ['ModerateMembers'],
  staffRole: 'MODERATOR',
  ephemeralReply: false,

  async execute(context: CommandContext): Promise<void> {
    const targetUser = context.interaction.options.getUser('user', true);
    const reason =
      context.interaction.options.getString('reason') ??
      context.translator.translate('common.value.noReason');

    const targetMember = await context.interaction.guild.members
      .fetch(targetUser.id)
      .catch(() => null);
    if (targetMember === null) {
      throw new NotFoundError('العضو غير موجود في الخادم', {
        userMessage: 'هذا المستخدم ليس عضواً في الخادم.',
      });
    }
    if (!targetMember.isCommunicationDisabled()) {
      throw new ValidationError('العضو غير مُسكت', {
        userMessage: 'هذا العضو ليس تحت الإسكات حالياً.',
      });
    }

    await targetMember.timeout(null, `${reason} — بواسطة ${context.interaction.user.tag}`);

    const moderationService = new ModerationService(context.services);
    await moderationService.record(
      {
        guild: context.interaction.guild,
        type: 'TIMEOUT_REMOVE',
        target: targetUser,
        moderator: context.interaction.user,
        reason,
        notifyTarget: true,
        targetMember,
      },
      context.translator,
    );

    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('moderation.timeout.remove', {
            user: `<@${targetUser.id}>`,
          }),
        ),
      ],
    });
  },
};
