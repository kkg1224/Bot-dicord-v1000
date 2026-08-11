import { SlashCommandBuilder } from 'discord.js';
import { NotFoundError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';
import { assertCanModerate } from '../../../shared/discord-utils.js';
import { ModerationService } from '../services/moderation-service.js';

const builder = new SlashCommandBuilder()
  .setName('kick')
  .setDescription('طرد عضو من الخادم')
  .addUserOption((option) =>
    option.setName('user').setDescription('العضو المستهدف').setRequired(true),
  )
  .addStringOption((option) => option.setName('reason').setDescription('سبب الطرد'));

/** أمر طرد عضو. */
export const kickCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['KickMembers'],
  requiredBotPermissions: ['KickMembers'],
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
    assertCanModerate(context.interaction.member, targetMember);

    const moderationService = new ModerationService(context.services);
    const moderationCase = await moderationService.record(
      {
        guild: context.interaction.guild,
        type: 'KICK',
        target: targetUser,
        moderator: context.interaction.user,
        reason,
        notifyTarget: true,
        targetMember,
      },
      context.translator,
    );

    await targetMember.kick(`${reason} — بواسطة ${context.interaction.user.tag}`);

    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('moderation.kick.success', {
            user: `<@${targetUser.id}>`,
            caseNumber: moderationCase.caseNumber,
          }),
        ),
      ],
    });
  },
};
