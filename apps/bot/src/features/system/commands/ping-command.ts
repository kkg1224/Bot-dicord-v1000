import { SlashCommandBuilder } from 'discord.js';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';

const builder = new SlashCommandBuilder().setName('ping').setDescription('قياس زمن استجابة البوت');

/** أمر قياس زمن الاستجابة. */
export const pingCommand: SlashCommand = {
  builder,
  cooldownMs: 5_000,
  requiredUserPermissions: [],
  requiredBotPermissions: ['SendMessages'],
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const latency = Date.now() - context.interaction.createdTimestamp;
    const gateway = Math.max(0, Math.round(context.interaction.client.ws.ping));
    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'INFO',
          context.translator.translate('system.ping.reply', { latency, gateway }),
        ),
      ],
    });
  },
};
