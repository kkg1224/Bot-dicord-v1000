import { SlashCommandBuilder } from 'discord.js';
import { formatDurationArabic } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed } from '../../../core/embeds.js';

const BYTES_IN_MEGABYTE = 1024 * 1024;

const builder = new SlashCommandBuilder()
  .setName('stats')
  .setDescription('عرض إحصائيات البوت والخادم');

/** أمر عرض إحصائيات التشغيل. */
export const statsCommand: SlashCommand = {
  builder,
  cooldownMs: 10_000,
  requiredUserPermissions: [],
  requiredBotPermissions: ['SendMessages', 'EmbedLinks'],
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const { client } = context.interaction;
    const statistics = await context.services.repositories.moderation.getStatistics(
      context.guildId,
    );
    const memoryMb = Math.round(process.memoryUsage().heapUsed / BYTES_IN_MEGABYTE);

    const embed = buildInfoEmbed(context.translator.translate('system.stats.title')).addFields(
      {
        name: context.translator.translate('system.stats.guilds'),
        value: String(client.guilds.cache.size),
        inline: true,
      },
      {
        name: context.translator.translate('system.stats.members'),
        value: String(context.interaction.guild.memberCount),
        inline: true,
      },
      {
        name: context.translator.translate('system.stats.uptime'),
        value: formatDurationArabic(client.uptime ?? 0),
        inline: true,
      },
      { name: 'الذاكرة المستخدمة', value: `${memoryMb} ميغابايت`, inline: true },
      { name: 'حالات الإشراف', value: String(statistics.total), inline: true },
      {
        name: 'تفصيل الحالات',
        value: `تحذيرات: ${statistics.warnings} · حظر: ${statistics.bans} · طرد: ${statistics.kicks} · إسكات: ${statistics.timeouts}`,
      },
    );
    await context.interaction.editReply({ embeds: [embed] });
  },
};
