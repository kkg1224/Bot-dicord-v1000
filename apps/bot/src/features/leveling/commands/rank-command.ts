import { AttachmentBuilder, SlashCommandBuilder } from 'discord.js';
import { toError } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { calculateProgress } from '../services/level-formula.js';
import { getLevelService } from '../services/level-service-registry.js';
import { renderRankCard } from '../services/rank-card.js';

const builder = new SlashCommandBuilder()
  .setName('rank')
  .setDescription('عرض بطاقة الرتبة والنقاط')
  .addUserOption((option) =>
    option.setName('member').setDescription('العضو المطلوب (الافتراضي: أنت)'),
  );

/** أمر عرض بطاقة رتبة العضو. */
export const rankCommand: SlashCommand = {
  builder,
  cooldownMs: 5_000,
  requiredUserPermissions: [],
  requiredBotPermissions: ['AttachFiles'],
  ephemeralReply: false,

  async execute(context: CommandContext): Promise<void> {
    const settings = await getLevelService(context.services).getSettings(context.guildId);
    if (!settings.enabled) {
      await context.interaction.editReply({
        embeds: [buildStatusEmbed('WARNING', context.translator.translate('leveling.disabled'))],
      });
      return;
    }

    const targetUser = context.interaction.options.getUser('member') ?? context.interaction.user;
    const member = await context.interaction.guild.members.fetch(targetUser.id).catch(() => null);
    const repository = context.services.repositories.levels;
    const record = await repository.getMember(context.guildId, targetUser.id);
    if (record === null || member === null) {
      await context.interaction.editReply({
        embeds: [buildStatusEmbed('INFO', context.translator.translate('leveling.rank.empty'))],
      });
      return;
    }

    const [rank, totalMembers] = await Promise.all([
      repository.getRank(context.guildId, record.xp),
      repository.countRanked(context.guildId),
    ]);
    const progress = calculateProgress(record.xp);

    try {
      const card = await renderRankCard({
        displayName: member.displayName,
        avatarUrl: member.displayAvatarURL({ extension: 'png', size: 256 }),
        level: progress.level,
        rank,
        totalMembers,
        currentLevelXp: progress.currentLevelXp,
        requiredLevelXp: progress.requiredLevelXp,
      });
      await context.interaction.editReply({
        files: [new AttachmentBuilder(card, { name: 'rank-card.png' })],
      });
    } catch (error) {
      // عند تعذّر توليد الصورة نعرض بديلاً نصياً بدل إفشال الأمر بالكامل
      context.services.logger.warn(
        { guildId: context.guildId, message: toError(error).message },
        'تعذّر توليد بطاقة الرتبة، سيُستخدم الرد النصي',
      );
      await context.interaction.editReply({
        embeds: [
          buildInfoEmbed(
            context.translator.translate('leveling.rank.title'),
            `${member.toString()}\nالمستوى: ${progress.level}\nالترتيب: ${rank} من ${totalMembers}\nالنقاط: ${progress.currentLevelXp} / ${progress.requiredLevelXp}`,
          ),
        ],
      });
    }
  },
};
