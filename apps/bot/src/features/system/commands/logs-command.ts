import { ChannelType, SlashCommandBuilder } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { LogSettingsUpdate } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';

const builder = new SlashCommandBuilder()
  .setName('logs')
  .setDescription('إدارة قنوات السجلات')
  .addSubcommand((subcommand) =>
    subcommand.setName('status').setDescription('عرض قنوات السجلات الحالية'),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('set')
      .setDescription('تحديد قناة لنوع سجلّ')
      .addStringOption((option) =>
        option
          .setName('kind')
          .setDescription('نوع السجلّ')
          .setRequired(true)
          .addChoices(
            { name: 'الإشراف', value: 'moderation' },
            { name: 'الحماية', value: 'protection' },
            { name: 'الأعضاء', value: 'member' },
          ),
      )
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('القناة النصية')
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('privacy')
      .setDescription('تفعيل وضع «بلا محتوى» في السجلات')
      .addBooleanOption((option) =>
        option.setName('content_free').setDescription('عدم تسجيل نصوص الرسائل').setRequired(true),
      ),
  );

/** أمر إدارة قنوات السجلات. */
export const logsCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['SendMessages', 'EmbedLinks'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const subcommand = context.interaction.options.getSubcommand(true);
    const repository = context.services.repositories.settings;

    switch (subcommand) {
      case 'status': {
        const settings = await repository.getLogSettings(context.guildId);
        const format = (channelId: string | null): string =>
          channelId === null ? 'غير محدّدة' : `<#${channelId}>`;
        await context.interaction.editReply({
          embeds: [
            buildInfoEmbed('قنوات السجلات').addFields(
              { name: 'الإشراف', value: format(settings.moderationChannelId), inline: true },
              { name: 'الحماية', value: format(settings.protectionChannelId), inline: true },
              { name: 'الأعضاء', value: format(settings.memberChannelId), inline: true },
              {
                name: 'وضع بلا محتوى',
                value: settings.contentFreeMode ? 'مُفعّل' : 'مُعطّل',
                inline: true,
              },
            ),
          ],
        });
        return;
      }
      case 'set': {
        const kind = context.interaction.options.getString('kind', true);
        const channelId = context.interaction.options.getChannel('channel', true).id;
        const update: LogSettingsUpdate =
          kind === 'moderation'
            ? { moderationChannelId: channelId }
            : kind === 'protection'
              ? { protectionChannelId: channelId }
              : { memberChannelId: channelId };
        await repository.updateLogSettings(context.guildId, update);
        await context.services.auditLog.invalidate(context.guildId);
        await context.interaction.editReply({
          embeds: [buildStatusEmbed('SUCCESS', `تم ضبط قناة السجلّ على <#${channelId}>.`)],
        });
        return;
      }
      case 'privacy': {
        await repository.updateLogSettings(context.guildId, {
          contentFreeMode: context.interaction.options.getBoolean('content_free', true),
        });
        await context.services.auditLog.invalidate(context.guildId);
        await context.interaction.editReply({
          embeds: [buildStatusEmbed('SUCCESS', 'تم تحديث إعدادات خصوصية السجلات.')],
        });
        return;
      }
      default:
        throw new ValidationError(`أمر فرعي غير معروف: ${subcommand}`, {
          userMessage: 'الأمر الفرعي المطلوب غير معروف.',
        });
    }
  },
};
