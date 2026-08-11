import { SlashCommandBuilder } from 'discord.js';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed } from '../../../core/embeds.js';

const builder = new SlashCommandBuilder()
  .setName('help')
  .setDescription('عرض قائمة الأوامر المتاحة');

/** مجموعات الأوامر كما تُعرض للمستخدم. */
const COMMAND_GROUPS: readonly (readonly [string, readonly string[]])[] = [
  ['النظام', ['/ping', '/stats', '/help', '/language']],
  ['الترحيب', ['/welcome', '/goodbye']],
  ['الرتب التلقائية', ['/autorole']],
  ['الحماية', ['/antiraid']],
  ['الإشراف', ['/warn', '/kick', '/ban', '/unban', '/timeout', '/untimeout', '/clear', '/case']],
  ['المستويات', ['/rank', '/leaderboard', '/levels']],
  ['التذاكر', ['/ticket']],
  ['التحقّق', ['/verification']],
  ['السجلات', ['/logs', '/staffrole']],
];

/** أمر عرض المساعدة. */
export const helpCommand: SlashCommand = {
  builder,
  cooldownMs: 5_000,
  requiredUserPermissions: [],
  requiredBotPermissions: ['SendMessages', 'EmbedLinks'],
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const embed = buildInfoEmbed(
      context.translator.translate('system.help.title'),
      context.translator.translate('system.help.description'),
    ).addFields(
      COMMAND_GROUPS.map(([name, commands]) => ({
        name,
        value: commands.join(' · '),
        inline: false,
      })),
    );
    await context.interaction.editReply({ embeds: [embed] });
  },
};
