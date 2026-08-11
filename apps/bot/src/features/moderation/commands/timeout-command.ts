import { SlashCommandBuilder } from 'discord.js';
import { formatDurationArabic, NotFoundError, parseDuration, ValidationError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';
import { assertCanModerate } from '../../../shared/discord-utils.js';
import { ModerationService } from '../services/moderation-service.js';

/** الحد الأقصى للإسكات في ديسكورد هو 28 يوماً. */
const MAX_TIMEOUT_MS = 28 * 86_400_000;

const builder = new SlashCommandBuilder()
  .setName('timeout')
  .setDescription('إسكات عضو لمدة محدّدة')
  .addUserOption((option) =>
    option.setName('user').setDescription('العضو المستهدف').setRequired(true),
  )
  .addStringOption((option) =>
    option.setName('duration').setDescription('المدة مثل 10m أو 2h أو 7d').setRequired(true),
  )
  .addStringOption((option) => option.setName('reason').setDescription('سبب الإسكات'));

/** أمر إسكات عضو مؤقتاً. */
export const timeoutCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ModerateMembers'],
  requiredBotPermissions: ['ModerateMembers'],
  staffRole: 'MODERATOR',
  ephemeralReply: false,

  async execute(context: CommandContext): Promise<void> {
    const targetUser = context.interaction.options.getUser('user', true);
    const durationMs = parseDuration(context.interaction.options.getString('duration', true));
    if (durationMs > MAX_TIMEOUT_MS) {
      throw new ValidationError('المدة تتجاوز الحد المسموح', {
        userMessage: 'أقصى مدة إسكات يسمح بها ديسكورد هي 28 يوماً.',
      });
    }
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

    await targetMember.timeout(durationMs, `${reason} — بواسطة ${context.interaction.user.tag}`);

    const moderationService = new ModerationService(context.services);
    const moderationCase = await moderationService.record(
      {
        guild: context.interaction.guild,
        type: 'TIMEOUT',
        target: targetUser,
        moderator: context.interaction.user,
        reason,
        durationMs,
        notifyTarget: true,
        targetMember,
      },
      context.translator,
    );

    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('moderation.timeout.success', {
            user: `<@${targetUser.id}>`,
            duration: formatDurationArabic(durationMs),
            caseNumber: moderationCase.caseNumber,
          }),
        ),
      ],
    });
  },
};
