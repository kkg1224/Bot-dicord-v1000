import { ChannelType, SlashCommandBuilder } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { LeaveSettingsUpdate } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';

const MAX_MESSAGE_LENGTH = 1800;

const builder = new SlashCommandBuilder()
  .setName('goodbye')
  .setDescription('إدارة رسائل المغادرة')
  .addSubcommand((subcommand) =>
    subcommand.setName('status').setDescription('عرض إعدادات المغادرة الحالية'),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('toggle')
      .setDescription('تفعيل أو تعطيل رسائل المغادرة')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('مُفعّل؟').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('channel')
      .setDescription('تحديد قناة المغادرة')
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
      .setName('message')
      .setDescription('تعديل نص رسالة المغادرة')
      .addStringOption((option) =>
        option.setName('content').setDescription('النص مع المتغيّرات المدعومة').setRequired(true),
      ),
  );

async function applyUpdate(context: CommandContext, data: LeaveSettingsUpdate): Promise<void> {
  await context.services.repositories.welcome.updateLeaveSettings(context.guildId, data);
  await context.interaction.editReply({
    embeds: [buildStatusEmbed('SUCCESS', 'تم تحديث إعدادات المغادرة.')],
  });
}

/** أمر إدارة رسائل المغادرة. */
export const goodbyeCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['SendMessages', 'EmbedLinks'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const subcommand = context.interaction.options.getSubcommand(true);
    switch (subcommand) {
      case 'status': {
        const settings = await context.services.repositories.welcome.getLeaveSettings(
          context.guildId,
        );
        const embed = buildInfoEmbed('إعدادات المغادرة').addFields(
          { name: 'الحالة', value: settings.enabled ? '✅ مُفعّل' : '❌ مُعطّل', inline: true },
          {
            name: 'القناة',
            value: settings.channelId === null ? 'غير محدّدة' : `<#${settings.channelId}>`,
            inline: true,
          },
          { name: 'النص', value: settings.messageContent.slice(0, 1000) },
        );
        await context.interaction.editReply({ embeds: [embed] });
        return;
      }
      case 'toggle':
        return applyUpdate(context, {
          enabled: context.interaction.options.getBoolean('enabled', true),
        });
      case 'channel':
        return applyUpdate(context, {
          channelId: context.interaction.options.getChannel('channel', true).id,
        });
      case 'message': {
        const content = context.interaction.options.getString('content', true);
        if (content.trim().length === 0 || content.length > MAX_MESSAGE_LENGTH) {
          throw new ValidationError('طول النص غير مقبول', {
            userMessage: `يجب أن يتراوح طول النص بين حرف واحد و${MAX_MESSAGE_LENGTH} حرفاً.`,
          });
        }
        return applyUpdate(context, { messageContent: content });
      }
      default:
        throw new ValidationError(`أمر فرعي غير معروف: ${subcommand}`, {
          userMessage: 'الأمر الفرعي المطلوب غير معروف.',
        });
    }
  },
};
