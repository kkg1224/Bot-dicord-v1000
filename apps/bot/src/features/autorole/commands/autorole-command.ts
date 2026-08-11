import { SlashCommandBuilder } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { AutoRoleTarget } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';

const MAX_AUTO_ROLES = 10;
const MAX_DELAY_SECONDS = 3_600;

const TARGET_LABELS_AR: Readonly<Record<AutoRoleTarget, string>> = {
  ALL: 'الجميع',
  HUMANS: 'الأعضاء فقط',
  BOTS: 'البوتات فقط',
};

const builder = new SlashCommandBuilder()
  .setName('autorole')
  .setDescription('إدارة الرتب التي تُمنح تلقائياً عند الانضمام')
  .addSubcommand((subcommand) =>
    subcommand
      .setName('add')
      .setDescription('إضافة رتبة تلقائية')
      .addRoleOption((option) =>
        option.setName('role').setDescription('الرتبة المطلوبة').setRequired(true),
      )
      .addStringOption((option) =>
        option
          .setName('target')
          .setDescription('الفئة المستهدفة')
          .addChoices(
            { name: 'الأعضاء فقط', value: 'HUMANS' },
            { name: 'البوتات فقط', value: 'BOTS' },
            { name: 'الجميع', value: 'ALL' },
          ),
      )
      .addIntegerOption((option) =>
        option
          .setName('delay')
          .setDescription('التأخير بالثواني قبل منح الرتبة')
          .setMinValue(0)
          .setMaxValue(MAX_DELAY_SECONDS),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('remove')
      .setDescription('إزالة رتبة تلقائية')
      .addRoleOption((option) =>
        option.setName('role').setDescription('الرتبة المطلوبة').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('list').setDescription('عرض الرتب التلقائية المُعدّة'),
  );

/** أمر إدارة الرتب التلقائية. */
export const autoRoleCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageRoles'],
  requiredBotPermissions: ['ManageRoles'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const subcommand = context.interaction.options.getSubcommand(true);
    const repository = context.services.repositories.autoRoles;

    switch (subcommand) {
      case 'add': {
        const role = context.interaction.options.getRole('role', true);
        const botMember = await context.interaction.guild.members.fetchMe();
        if (botMember.roles.highest.comparePositionTo(role.id) <= 0) {
          throw new ValidationError('رتبة البوت أدنى من الرتبة المطلوبة', {
            userMessage: context.translator.translate('autorole.hierarchyBlocked', {
              role: role.name,
            }),
          });
        }
        if (role.id === context.guildId) {
          throw new ValidationError('لا يمكن استخدام رتبة @everyone', {
            userMessage: 'لا يمكن استخدام رتبة @everyone كرتبة تلقائية.',
          });
        }
        const existing = await repository.list(context.guildId);
        const alreadyConfigured = existing.some((entry) => entry.roleId === role.id);
        if (!alreadyConfigured && existing.length >= MAX_AUTO_ROLES) {
          throw new ValidationError('تجاوز الحد الأقصى للرتب التلقائية', {
            userMessage: `لا يمكن إضافة أكثر من ${MAX_AUTO_ROLES} رتب تلقائية.`,
          });
        }
        const target = (context.interaction.options.getString('target') ??
          'HUMANS') as AutoRoleTarget;
        await repository.upsert({
          guildId: context.guildId,
          roleId: role.id,
          target,
          delaySeconds: context.interaction.options.getInteger('delay') ?? 0,
        });
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'SUCCESS',
              context.translator.translate('autorole.added', { role: `<@&${role.id}>` }),
            ),
          ],
        });
        return;
      }
      case 'remove': {
        const role = context.interaction.options.getRole('role', true);
        const removed = await repository.remove(context.guildId, role.id);
        await context.interaction.editReply({
          embeds: [
            removed
              ? buildStatusEmbed(
                  'SUCCESS',
                  context.translator.translate('autorole.removed', { role: `<@&${role.id}>` }),
                )
              : buildStatusEmbed('WARNING', 'هذه الرتبة ليست ضمن الرتب التلقائية.'),
          ],
        });
        return;
      }
      case 'list': {
        const roles = await repository.list(context.guildId);
        if (roles.length === 0) {
          await context.interaction.editReply({
            embeds: [buildStatusEmbed('INFO', context.translator.translate('autorole.empty'))],
          });
          return;
        }
        const description = roles
          .map(
            (entry) =>
              `• <@&${entry.roleId}> — ${TARGET_LABELS_AR[entry.target]} — تأخير: ${entry.delaySeconds} ثانية`,
          )
          .join('\n');
        await context.interaction.editReply({
          embeds: [buildInfoEmbed(context.translator.translate('autorole.listTitle'), description)],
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
