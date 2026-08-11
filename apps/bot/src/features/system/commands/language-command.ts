import { SlashCommandBuilder } from 'discord.js';
import { isSupportedLocale, ValidationError } from '@nexus/core';
import type { Locale } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildStatusEmbed } from '../../../core/embeds.js';

const builder = new SlashCommandBuilder()
  .setName('language')
  .setDescription('تغيير لغة ردود البوت في هذا الخادم')
  .addStringOption((option) =>
    option
      .setName('locale')
      .setDescription('اللغة المطلوبة')
      .setRequired(true)
      .addChoices({ name: 'العربية', value: 'ar' }, { name: 'English', value: 'en' }),
  );

/** أمر تغيير لغة الخادم. */
export const languageCommand: SlashCommand = {
  builder,
  cooldownMs: 5_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['SendMessages'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const locale = context.interaction.options.getString('locale', true);
    if (!isSupportedLocale(locale)) {
      throw new ValidationError('لغة غير مدعومة', { userMessage: 'اللغة المطلوبة غير مدعومة.' });
    }
    await context.services.repositories.guilds.setLocale(context.guildId, locale as Locale);
    await context.services.guildContext.invalidate(context.guildId);

    const translator = context.services.translatorFor(locale);
    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          locale === 'ar' ? 'تم ضبط لغة الخادم على العربية.' : 'Server language set to English.',
        ).setFooter({ text: translator.translate('system.help.description') }),
      ],
    });
  },
};
