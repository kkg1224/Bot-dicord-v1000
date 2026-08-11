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
            { name: 'الرسائل', value: 'message' },
            { name: 'الخادم', value: 'server' },
            { name: 'الصوت', value: 'voice' },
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
      .setName('toggle')
      .setDescription('تفعيل أو تعطيل أنواع الأحداث المُسجّلة')
      .addBooleanOption((option) => option.setName('messages').setDescription('أحداث الرسائل'))
      .addBooleanOption((option) => option.setName('members').setDescription('أحداث الأعضاء'))
      .addBooleanOption((option) => option.setName('server').setDescription('أحداث الخادم'))
      .addBooleanOption((option) => option.setName('voice').setDescription('الأحداث الصوتية')),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('privacy')
      .setDescription('تفعيل وضع «بلا محتوى» في السجلات')
      .addBooleanOption((option) =>
        option.setName('content_free').setDescription('عدم تسجيل نصوص الرسائل').setRequired(true),
      ),
  );

/** تحويل نوع السجلّ إلى حقل القناة الموافق له. */
function buildChannelUpdate(kind: string, channelId: string): LogSettingsUpdate {
  switch (kind) {
    case 'moderation':
      return { moderationChannelId: channelId };
    case 'protection':
      return { protectionChannelId: channelId };
    case 'member':
      return { memberChannelId: channelId };
    case 'message':
      return { messageChannelId: channelId };
    case 'server':
      return { serverChannelId: channelId };
    case 'voice':
      return { voiceChannelId: channelId };
    default:
      throw new ValidationError(`نوع سجلّ غير معروف: ${kind}`, {
        userMessage: 'نوع السجلّ المطلوب غير معروف.',
      });
  }
}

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
              { name: 'الرسائل', value: format(settings.messageChannelId), inline: true },
              { name: 'الخادم', value: format(settings.serverChannelId), inline: true },
              { name: 'الصوت', value: format(settings.voiceChannelId), inline: true },
              {
                name: 'الأنواع المُفعّلة',
                value: [
                  `الرسائل: ${settings.logMessageEvents ? 'نعم' : 'لا'}`,
                  `الأعضاء: ${settings.logMemberEvents ? 'نعم' : 'لا'}`,
                  `الخادم: ${settings.logServerEvents ? 'نعم' : 'لا'}`,
                  `الصوت: ${settings.logVoiceEvents ? 'نعم' : 'لا'}`,
                ].join('\n'),
              },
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
        await repository.updateLogSettings(context.guildId, buildChannelUpdate(kind, channelId));
        await context.services.auditLog.invalidate(context.guildId);
        await context.interaction.editReply({
          embeds: [buildStatusEmbed('SUCCESS', `تم ضبط قناة السجلّ على <#${channelId}>.`)],
        });
        return;
      }
      case 'toggle': {
        const options = context.interaction.options;
        const messages = options.getBoolean('messages');
        const members = options.getBoolean('members');
        const server = options.getBoolean('server');
        const voice = options.getBoolean('voice');
        await repository.updateLogSettings(context.guildId, {
          ...(messages === null ? {} : { logMessageEvents: messages }),
          ...(members === null ? {} : { logMemberEvents: members }),
          ...(server === null ? {} : { logServerEvents: server }),
          ...(voice === null ? {} : { logVoiceEvents: voice }),
        });
        await context.services.auditLog.invalidate(context.guildId);
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed('SUCCESS', context.translator.translate('logging.settings.updated')),
          ],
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
