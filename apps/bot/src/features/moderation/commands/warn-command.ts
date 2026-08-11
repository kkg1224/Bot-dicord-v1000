import { SlashCommandBuilder, type EmbedField } from 'discord.js';
import { NotFoundError, ValidationError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { assertCanModerate } from '../../../shared/discord-utils.js';
import { ModerationService } from '../services/moderation-service.js';

const MAX_LISTED_WARNINGS = 10;
const MAX_REASON_LENGTH = 500;

const builder = new SlashCommandBuilder()
  .setName('warn')
  .setDescription('إدارة تحذيرات الأعضاء')
  .addSubcommand((subcommand) =>
    subcommand
      .setName('add')
      .setDescription('تحذير عضو')
      .addUserOption((option) =>
        option.setName('user').setDescription('العضو المستهدف').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('reason').setDescription('سبب التحذير').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('list')
      .setDescription('عرض تحذيرات عضو')
      .addUserOption((option) =>
        option.setName('user').setDescription('العضو المستهدف').setRequired(true),
      ),
  );

/** أمر التحذيرات: إضافة وعرض. */
export const warnCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ModerateMembers'],
  requiredBotPermissions: ['SendMessages'],
  staffRole: 'MODERATOR',
  ephemeralReply: false,

  async execute(context: CommandContext): Promise<void> {
    const subcommand = context.interaction.options.getSubcommand(true);
    const targetUser = context.interaction.options.getUser('user', true);

    if (subcommand === 'list') {
      const warnings = await context.services.repositories.moderation.listByUser(
        context.guildId,
        targetUser.id,
        ['WARN'],
        MAX_LISTED_WARNINGS,
      );
      if (warnings.length === 0) {
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'INFO',
              context.translator.translate('moderation.warn.empty', {
                user: `<@${targetUser.id}>`,
              }),
            ),
          ],
        });
        return;
      }
      const fields: EmbedField[] = warnings.map((entry) => ({
        name: `#${entry.caseNumber} — <t:${Math.floor(entry.createdAt.getTime() / 1000)}:R>`,
        value: `${entry.reason}\n${context.translator.translate('common.label.moderator')}: <@${entry.moderatorId}>`,
        inline: false,
      }));
      await context.interaction.editReply({
        embeds: [
          buildInfoEmbed(
            context.translator.translate('moderation.warn.listTitle', { user: targetUser.tag }),
          ).addFields(fields),
        ],
      });
      return;
    }

    const reason = context.interaction.options.getString('reason', true);
    if (reason.trim().length === 0 || reason.length > MAX_REASON_LENGTH) {
      throw new ValidationError('طول السبب غير مقبول', {
        userMessage: `يجب أن يتراوح طول السبب بين حرف واحد و${MAX_REASON_LENGTH} حرفاً.`,
      });
    }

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
        type: 'WARN',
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
          context.translator.translate('moderation.warn.success', {
            user: `<@${targetUser.id}>`,
            caseNumber: moderationCase.caseNumber,
          }),
        ),
      ],
    });
  },
};
