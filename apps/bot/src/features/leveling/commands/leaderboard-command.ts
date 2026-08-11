import { SlashCommandBuilder } from 'discord.js';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { getLevelService } from '../services/level-service-registry.js';

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 25;
/** رموز المراكز الثلاثة الأولى. */
const MEDALS = ['🥇', '🥈', '🥉'] as const;

const builder = new SlashCommandBuilder()
  .setName('leaderboard')
  .setDescription('عرض لوحة صدارة النقاط في الخادم')
  .addIntegerOption((option) =>
    option
      .setName('count')
      .setDescription('عدد الأعضاء المعروضين')
      .setMinValue(3)
      .setMaxValue(MAX_LIMIT),
  );

/** أمر عرض لوحة الصدارة. */
export const leaderboardCommand: SlashCommand = {
  builder,
  cooldownMs: 5_000,
  requiredUserPermissions: [],
  requiredBotPermissions: [],
  ephemeralReply: false,

  async execute(context: CommandContext): Promise<void> {
    const settings = await getLevelService(context.services).getSettings(context.guildId);
    if (!settings.enabled) {
      await context.interaction.editReply({
        embeds: [buildStatusEmbed('WARNING', context.translator.translate('leveling.disabled'))],
      });
      return;
    }

    const limit = context.interaction.options.getInteger('count') ?? DEFAULT_LIMIT;
    const entries = await context.services.repositories.levels.getLeaderboard(
      context.guildId,
      limit,
    );
    if (entries.length === 0) {
      await context.interaction.editReply({
        embeds: [
          buildStatusEmbed('INFO', context.translator.translate('leveling.leaderboard.empty')),
        ],
      });
      return;
    }

    const lines = entries.map((entry) => {
      const medal = MEDALS[entry.rank - 1] ?? `**${entry.rank}.**`;
      return `${medal} <@${entry.userId}> — المستوى ${entry.level} • ${entry.xp} نقطة`;
    });
    await context.interaction.editReply({
      embeds: [
        buildInfoEmbed(
          context.translator.translate('leveling.leaderboard.title'),
          lines.join('\n'),
        ),
      ],
      allowedMentions: { parse: [] },
    });
  },
};
