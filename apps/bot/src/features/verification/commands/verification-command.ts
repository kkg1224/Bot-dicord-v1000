import { ChannelType, SlashCommandBuilder, type TextChannel } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { VerificationMethod } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { getVerificationService } from '../services/verification-service-registry.js';

const MAX_TIMEOUT_MINUTES = 1_440;
const MAX_TEXT_LENGTH = 400;

const builder = new SlashCommandBuilder()
  .setName('verification')
  .setDescription('إدارة نظام التحقّق من الأعضاء')
  .addSubcommand((subcommand) =>
    subcommand
      .setName('setup')
      .setDescription('ضبط إعدادات التحقّق')
      .addBooleanOption((option) => option.setName('enabled').setDescription('تفعيل النظام'))
      .addStringOption((option) =>
        option
          .setName('method')
          .setDescription('طريقة التحقّق')
          .addChoices(
            { name: 'زر مباشر', value: 'BUTTON' },
            { name: 'رمز كابتشا', value: 'CAPTCHA' },
          ),
      )
      .addRoleOption((option) => option.setName('verified').setDescription('رتبة المتحقّقين'))
      .addRoleOption((option) =>
        option.setName('unverified').setDescription('رتبة تُسحب بعد التحقّق'),
      )
      .addIntegerOption((option) =>
        option
          .setName('timeout')
          .setDescription('مهلة التحقّق بالدقائق (0 = بلا مهلة)')
          .setMinValue(0)
          .setMaxValue(MAX_TIMEOUT_MINUTES),
      )
      .addBooleanOption((option) =>
        option.setName('kick').setDescription('طرد العضو عند انتهاء المهلة'),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('panel')
      .setDescription('نشر لوحة التحقّق')
      .addChannelOption((option) =>
        option
          .setName('channel')
          .setDescription('قناة نشر اللوحة')
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('title').setDescription('عنوان اللوحة').setMaxLength(MAX_TEXT_LENGTH),
      )
      .addStringOption((option) =>
        option.setName('description').setDescription('وصف اللوحة').setMaxLength(MAX_TEXT_LENGTH),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('stats').setDescription('عدد الأعضاء المتحقّقين'),
  );

/** أمر إدارة نظام التحقّق. */
export const verificationCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['ManageRoles'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const repository = context.services.repositories.verification;
    const subcommand = context.interaction.options.getSubcommand(true);

    switch (subcommand) {
      case 'setup': {
        const current = await repository.getSettings(context.guildId);
        const verifiedRole = context.interaction.options.getRole('verified');
        const enabled = context.interaction.options.getBoolean('enabled') ?? current.enabled;
        const verifiedRoleId = verifiedRole === null ? current.verifiedRoleId : verifiedRole.id;
        if (enabled && verifiedRoleId === null) {
          throw new ValidationError('رتبة التحقّق غير محدّدة', {
            userMessage: context.translator.translate('verification.settings.roleMissing'),
          });
        }
        if (verifiedRole !== null) {
          const botMember = await context.interaction.guild.members.fetchMe();
          if (botMember.roles.highest.comparePositionTo(verifiedRole.id) <= 0) {
            throw new ValidationError('رتبة البوت أدنى من رتبة التحقّق', {
              userMessage: 'رتبة البوت يجب أن تكون أعلى من رتبة التحقّق.',
            });
          }
        }
        const unverifiedRole = context.interaction.options.getRole('unverified');
        const method = context.interaction.options.getString('method');
        await repository.updateSettings(context.guildId, {
          enabled,
          verifiedRoleId,
          unverifiedRoleId: unverifiedRole === null ? current.unverifiedRoleId : unverifiedRole.id,
          ...(method === null ? {} : { method: method as VerificationMethod }),
          timeoutMinutes:
            context.interaction.options.getInteger('timeout') ?? current.timeoutMinutes,
          kickOnTimeout: context.interaction.options.getBoolean('kick') ?? current.kickOnTimeout,
        });
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'SUCCESS',
              context.translator.translate('verification.settings.updated'),
            ),
          ],
        });
        return;
      }
      case 'panel': {
        const channel = context.interaction.options.getChannel('channel', true);
        const resolved = await context.interaction.guild.channels.fetch(channel.id);
        if (resolved === null || resolved.type !== ChannelType.GuildText) {
          throw new ValidationError('قناة غير صالحة', {
            userMessage: 'اختر قناة نصية صالحة لنشر اللوحة.',
          });
        }
        const title = context.interaction.options.getString('title');
        const description = context.interaction.options.getString('description');
        const settings = await repository.updateSettings(context.guildId, {
          channelId: resolved.id,
          ...(title === null ? {} : { panelTitle: title }),
          ...(description === null ? {} : { panelDescription: description }),
        });
        const panel = getVerificationService(context.services).buildPanel(settings);
        await (resolved as TextChannel).send({
          embeds: [panel.embed],
          components: [panel.row],
        });
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'SUCCESS',
              context.translator.translate('verification.panel.sent', {
                channel: `<#${resolved.id}>`,
              }),
            ),
          ],
        });
        return;
      }
      case 'stats': {
        const total = await repository.countVerified(context.guildId);
        await context.interaction.editReply({
          embeds: [buildInfoEmbed('إحصائيات التحقّق', `عدد الأعضاء المتحقّقين: ${total}`)],
        });
        return;
      }
      default:
        throw new ValidationError(`أمر فرعي غير معروف: ${subcommand}`);
    }
  },
};
