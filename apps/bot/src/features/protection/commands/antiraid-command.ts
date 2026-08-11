import { ChannelType, SlashCommandBuilder } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { AntiRaidAction, AntiRaidSettingsUpdate } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { ANTI_RAID_ACTION_LABELS_AR } from '../services/raid-guard.js';

const MIN_THRESHOLD = 3;
const MAX_THRESHOLD = 50;
const MIN_INTERVAL_SECONDS = 5;
const MAX_INTERVAL_SECONDS = 300;
const MAX_ACCOUNT_AGE_DAYS = 365;
const MAX_PUNISHMENT_MINUTES = 40_320;

const builder = new SlashCommandBuilder()
  .setName('antiraid')
  .setDescription('إدارة الحماية من الاجتياح')
  .addSubcommand((subcommand) =>
    subcommand.setName('status').setDescription('عرض حالة الحماية وإعداداتها'),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('toggle')
      .setDescription('تفعيل أو تعطيل الحماية')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('مُفعّل؟').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('config')
      .setDescription('ضبط معايير الرصد والإجراء')
      .addIntegerOption((option) =>
        option
          .setName('threshold')
          .setDescription('عدد الانضمامات التي تُعدّ اجتياحاً')
          .setMinValue(MIN_THRESHOLD)
          .setMaxValue(MAX_THRESHOLD),
      )
      .addIntegerOption((option) =>
        option
          .setName('interval')
          .setDescription('النافذة الزمنية بالثواني')
          .setMinValue(MIN_INTERVAL_SECONDS)
          .setMaxValue(MAX_INTERVAL_SECONDS),
      )
      .addStringOption((option) =>
        option
          .setName('action')
          .setDescription('الإجراء عند الرصد')
          .addChoices(
            { name: 'تنبيه فقط', value: 'ALERT_ONLY' },
            { name: 'إسكات مؤقّت', value: 'TIMEOUT' },
            { name: 'طرد', value: 'KICK' },
            { name: 'حظر', value: 'BAN' },
          ),
      )
      .addIntegerOption((option) =>
        option
          .setName('punishment_minutes')
          .setDescription('مدة العقوبة/الطوارئ بالدقائق')
          .setMinValue(1)
          .setMaxValue(MAX_PUNISHMENT_MINUTES),
      )
      .addIntegerOption((option) =>
        option
          .setName('min_account_age')
          .setDescription('أقل عمر مسموح للحساب بالأيام (0 = تعطيل)')
          .setMinValue(0)
          .setMaxValue(MAX_ACCOUNT_AGE_DAYS),
      )
      .addBooleanOption((option) =>
        option.setName('lockdown').setDescription('تفعيل وضع الطوارئ تلقائياً عند الرصد'),
      )
      .addChannelOption((option) =>
        option
          .setName('alert_channel')
          .setDescription('قناة تنبيهات الحماية')
          .addChannelTypes(ChannelType.GuildText),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('lockdown')
      .setDescription('تفعيل أو إنهاء وضع الطوارئ يدوياً')
      .addBooleanOption((option) =>
        option.setName('active').setDescription('تفعيل وضع الطوارئ؟').setRequired(true),
      ),
  );

/** أمر إدارة الحماية من الاجتياح. */
export const antiRaidCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['KickMembers', 'ModerateMembers'],
  staffRole: 'PROTECTION_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const subcommand = context.interaction.options.getSubcommand(true);
    const repository = context.services.repositories.antiRaid;

    switch (subcommand) {
      case 'status': {
        const settings = await repository.getSettings(context.guildId);
        const incidents = await repository.listRecentIncidents(context.guildId, 3);
        const embed = buildInfoEmbed(
          context.translator.translate('protection.antiraid.statusTitle'),
        ).addFields(
          { name: 'الحالة', value: settings.enabled ? '✅ مُفعّلة' : '❌ مُعطّلة', inline: true },
          {
            name: 'حد الرصد',
            value: `${settings.joinThreshold} انضمام / ${settings.intervalSeconds} ثانية`,
            inline: true,
          },
          { name: 'الإجراء', value: ANTI_RAID_ACTION_LABELS_AR[settings.action], inline: true },
          {
            name: 'مدة العقوبة',
            value: `${settings.punishmentDurationMinutes} دقيقة`,
            inline: true,
          },
          {
            name: 'أقل عمر للحساب',
            value:
              settings.minimumAccountAgeDays === 0
                ? 'بدون تحقّق'
                : `${settings.minimumAccountAgeDays} يوم`,
            inline: true,
          },
          {
            name: 'وضع الطوارئ',
            value: settings.lockdownActive
              ? 'نشط الآن'
              : settings.lockdownEnabled
                ? 'تلقائي'
                : 'معطّل',
            inline: true,
          },
          {
            name: 'آخر الحوادث',
            value:
              incidents.length === 0
                ? 'لا توجد حوادث مسجّلة.'
                : incidents
                    .map(
                      (incident) =>
                        `• <t:${Math.floor(incident.detectedAt.getTime() / 1000)}:R> — ${ANTI_RAID_ACTION_LABELS_AR[incident.actionTaken]} على ${incident.affectedUserIds.length} عضو`,
                    )
                    .join('\n'),
          },
        );
        await context.interaction.editReply({ embeds: [embed] });
        return;
      }
      case 'toggle': {
        const enabled = context.interaction.options.getBoolean('enabled', true);
        await repository.updateSettings(context.guildId, { enabled });
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'SUCCESS',
              context.translator.translate(
                enabled ? 'protection.antiraid.enabled' : 'protection.antiraid.disabled',
              ),
            ),
          ],
        });
        return;
      }
      case 'config': {
        const threshold = context.interaction.options.getInteger('threshold');
        const interval = context.interaction.options.getInteger('interval');
        const action = context.interaction.options.getString('action');
        const punishmentMinutes = context.interaction.options.getInteger('punishment_minutes');
        const minAccountAge = context.interaction.options.getInteger('min_account_age');
        const lockdown = context.interaction.options.getBoolean('lockdown');
        const alertChannel = context.interaction.options.getChannel('alert_channel');

        const update: AntiRaidSettingsUpdate = {
          ...(threshold === null ? {} : { joinThreshold: threshold }),
          ...(interval === null ? {} : { intervalSeconds: interval }),
          ...(action === null ? {} : { action: action as AntiRaidAction }),
          ...(punishmentMinutes === null ? {} : { punishmentDurationMinutes: punishmentMinutes }),
          ...(minAccountAge === null ? {} : { minimumAccountAgeDays: minAccountAge }),
          ...(lockdown === null ? {} : { lockdownEnabled: lockdown }),
          ...(alertChannel === null ? {} : { alertChannelId: alertChannel.id }),
        };
        if (Object.keys(update).length === 0) {
          throw new ValidationError('لم يُحدَّد أي خيار', {
            userMessage: 'حدّد خياراً واحداً على الأقل لتعديله.',
          });
        }
        await repository.updateSettings(context.guildId, update);
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              'SUCCESS',
              context.translator.translate('protection.antiraid.configured'),
            ),
          ],
        });
        return;
      }
      case 'lockdown': {
        const active = context.interaction.options.getBoolean('active', true);
        const settings = await repository.getSettings(context.guildId);
        await repository.updateSettings(context.guildId, {
          lockdownActive: active,
          lockdownUntil: active
            ? new Date(Date.now() + settings.punishmentDurationMinutes * 60_000)
            : null,
        });
        await context.interaction.editReply({
          embeds: [
            buildStatusEmbed(
              active ? 'WARNING' : 'SUCCESS',
              context.translator.translate(
                active ? 'protection.antiraid.lockdownOn' : 'protection.antiraid.lockdownOff',
              ),
            ),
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
