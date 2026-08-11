import { SlashCommandBuilder } from 'discord.js';
import { isStaffRoleKey, STAFF_ROLE_LABELS_AR, ValidationError } from '@nexus/core';
import type { StaffRoleKey } from '@nexus/core';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';

const ROLE_CHOICES = [
  { name: 'مشرف', value: 'MODERATOR' },
  { name: 'مسؤول الحماية', value: 'PROTECTION_MANAGER' },
  { name: 'مسؤول الإعدادات', value: 'CONFIG_MANAGER' },
  { name: 'موظّف الدعم', value: 'SUPPORT_AGENT' },
] as const;

const builder = new SlashCommandBuilder()
  .setName('staffrole')
  .setDescription('ربط الرتب الوظيفية برتب الخادم')
  .addSubcommand((subcommand) =>
    subcommand.setName('list').setDescription('عرض الرتب الوظيفية المربوطة'),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('set')
      .setDescription('ربط رتبة وظيفية برتبة في الخادم')
      .addStringOption((option) =>
        option
          .setName('key')
          .setDescription('الرتبة الوظيفية')
          .setRequired(true)
          .addChoices(...ROLE_CHOICES),
      )
      .addRoleOption((option) =>
        option.setName('role').setDescription('رتبة الخادم').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('remove')
      .setDescription('إلغاء ربط رتبة وظيفية')
      .addStringOption((option) =>
        option
          .setName('key')
          .setDescription('الرتبة الوظيفية')
          .setRequired(true)
          .addChoices(...ROLE_CHOICES),
      ),
  );

/** التحقق من مفتاح الرتبة الوظيفية القادم من التفاعل. */
function parseStaffRoleKey(value: string): StaffRoleKey {
  if (!isStaffRoleKey(value)) {
    throw new ValidationError('مفتاح رتبة وظيفية غير معروف', {
      userMessage: 'الرتبة الوظيفية المطلوبة غير معروفة.',
    });
  }
  return value;
}

/** أمر إدارة الرتب الوظيفية. */
export const staffRoleCommand: SlashCommand = {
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
      case 'list': {
        const mappings = await repository.listStaffRoles(context.guildId);
        const description =
          mappings.length === 0
            ? 'لا توجد رتب وظيفية مربوطة؛ يُشترط حالياً امتلاك صلاحية «إدارة الخادم».'
            : mappings
                .map((mapping) => `• ${STAFF_ROLE_LABELS_AR[mapping.key]}: <@&${mapping.roleId}>`)
                .join('\n');
        await context.interaction.editReply({
          embeds: [buildInfoEmbed('الرتب الوظيفية', description)],
        });
        return;
      }
      case 'set': {
        const key = parseStaffRoleKey(context.interaction.options.getString('key', true));
        const role = context.interaction.options.getRole('role', true);
        await repository.setStaffRole(context.guildId, key, role.id);
        await context.services.permissions.invalidateGuild(context.guildId);
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'SUCCESS',
              `تم ربط «${STAFF_ROLE_LABELS_AR[key]}» بالرتبة <@&${role.id}>.`,
            ),
          ],
        });
        return;
      }
      case 'remove': {
        const key = parseStaffRoleKey(context.interaction.options.getString('key', true));
        const removed = await repository.removeStaffRole(context.guildId, key);
        await context.services.permissions.invalidateGuild(context.guildId);
        await context.interaction.editReply({
          embeds: [
            removed
              ? buildStatusEmbed('SUCCESS', `تم إلغاء ربط «${STAFF_ROLE_LABELS_AR[key]}».`)
              : buildStatusEmbed('WARNING', 'لا يوجد ربط لهذه الرتبة الوظيفية.'),
          ],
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
