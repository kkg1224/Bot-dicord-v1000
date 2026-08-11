import { ChannelType, SlashCommandBuilder } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { WelcomeSettingsUpdate } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { WelcomeService } from '../services/welcome-service.js';
import { SUPPORTED_PLACEHOLDERS } from '../../../shared/placeholders.js';

const MAX_MESSAGE_LENGTH = 1800;
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/iu;

const builder = new SlashCommandBuilder()
  .setName('welcome')
  .setDescription('إدارة رسائل الترحيب بالأعضاء الجدد')
  .addSubcommand((subcommand) =>
    subcommand.setName('status').setDescription('عرض إعدادات الترحيب الحالية'),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('toggle')
      .setDescription('تفعيل أو تعطيل نظام الترحيب')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('مُفعّل؟').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('channel')
      .setDescription('تحديد قناة الترحيب')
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
      .setDescription('تعديل نص رسالة الترحيب')
      .addStringOption((option) =>
        option.setName('content').setDescription('النص مع المتغيّرات المدعومة').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('embed')
      .setDescription('ضبط الرسالة المضمّنة')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('استخدام رسالة مضمّنة؟').setRequired(true),
      )
      .addStringOption((option) => option.setName('title').setDescription('العنوان'))
      .addStringOption((option) => option.setName('description').setDescription('الوصف'))
      .addStringOption((option) => option.setName('color').setDescription('لون بصيغة #RRGGBB')),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('card')
      .setDescription('ضبط بطاقة الترحيب المصوّرة')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('تفعيل البطاقة؟').setRequired(true),
      )
      .addStringOption((option) =>
        option.setName('background_url').setDescription('رابط خلفية https اختياري'),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('dm')
      .setDescription('ضبط الرسالة الخاصة للعضو الجديد')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('تفعيل الرسالة الخاصة؟').setRequired(true),
      )
      .addStringOption((option) => option.setName('message').setDescription('نص الرسالة الخاصة')),
  )
  .addSubcommand((subcommand) =>
    subcommand.setName('test').setDescription('إرسال رسالة ترحيب تجريبية باستخدام حسابك'),
  );

/** التحقق من طول النص المُدخل. */
function assertMessageLength(value: string): string {
  if (value.trim().length === 0 || value.length > MAX_MESSAGE_LENGTH) {
    throw new ValidationError('طول النص غير مقبول', {
      userMessage: `يجب أن يتراوح طول النص بين حرف واحد و${MAX_MESSAGE_LENGTH} حرفاً.`,
    });
  }
  return value;
}

/** التحقق من صيغة اللون. */
function assertHexColor(value: string): string {
  if (!HEX_COLOR_PATTERN.test(value.trim())) {
    throw new ValidationError('صيغة اللون غير صالحة', {
      userMessage: 'صيغة اللون يجب أن تكون مثل #5865F2.',
    });
  }
  return value.trim();
}

async function handleStatus(context: CommandContext): Promise<void> {
  const settings = await context.services.repositories.welcome.getWelcomeSettings(context.guildId);
  const embed = buildInfoEmbed('إعدادات الترحيب').addFields(
    { name: 'الحالة', value: settings.enabled ? '✅ مُفعّل' : '❌ مُعطّل', inline: true },
    {
      name: 'القناة',
      value: settings.channelId === null ? 'غير محدّدة' : `<#${settings.channelId}>`,
      inline: true,
    },
    { name: 'رسالة مضمّنة', value: settings.useEmbed ? 'نعم' : 'لا', inline: true },
    { name: 'البطاقة المصوّرة', value: settings.cardEnabled ? 'مُفعّلة' : 'مُعطّلة', inline: true },
    { name: 'رسالة خاصة', value: settings.dmEnabled ? 'مُفعّلة' : 'مُعطّلة', inline: true },
    { name: 'النص', value: settings.messageContent.slice(0, 1000) },
    { name: 'المتغيّرات المدعومة', value: SUPPORTED_PLACEHOLDERS.join(' · ') },
  );
  await context.interaction.editReply({ embeds: [embed] });
}

async function applyUpdate(context: CommandContext, data: WelcomeSettingsUpdate): Promise<void> {
  await context.services.repositories.welcome.updateWelcomeSettings(context.guildId, data);
  await context.interaction.editReply({
    embeds: [buildStatusEmbed('SUCCESS', context.translator.translate('welcome.settings.updated'))],
  });
}

async function handleTest(context: CommandContext): Promise<void> {
  const settings = await context.services.repositories.welcome.getWelcomeSettings(context.guildId);
  if (settings.channelId === null) {
    throw new ValidationError('قناة الترحيب غير محدّدة', {
      userMessage: context.translator.translate('welcome.settings.channelMissing'),
    });
  }
  const welcomeService = new WelcomeService(context.services);
  const sent = await welcomeService.sendWelcome(context.interaction.member, {
    ...settings,
    enabled: true,
  });
  await context.interaction.editReply({
    embeds: [
      sent
        ? buildStatusEmbed(
            'SUCCESS',
            context.translator.translate('welcome.test.sent', {
              channel: `<#${settings.channelId}>`,
            }),
          )
        : buildStatusEmbed(
            'ERROR',
            context.translator.translate('welcome.settings.channelMissing'),
          ),
    ],
  });
}

/** أمر إدارة نظام الترحيب. */
export const welcomeCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['SendMessages', 'EmbedLinks', 'AttachFiles'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const subcommand = context.interaction.options.getSubcommand(true);
    switch (subcommand) {
      case 'status':
        return handleStatus(context);
      case 'toggle':
        return applyUpdate(context, {
          enabled: context.interaction.options.getBoolean('enabled', true),
        });
      case 'channel':
        return applyUpdate(context, {
          channelId: context.interaction.options.getChannel('channel', true).id,
        });
      case 'message':
        return applyUpdate(context, {
          messageContent: assertMessageLength(
            context.interaction.options.getString('content', true),
          ),
        });
      case 'embed': {
        const title = context.interaction.options.getString('title');
        const description = context.interaction.options.getString('description');
        const color = context.interaction.options.getString('color');
        return applyUpdate(context, {
          useEmbed: context.interaction.options.getBoolean('enabled', true),
          ...(title === null ? {} : { embedTitle: assertMessageLength(title) }),
          ...(description === null ? {} : { embedDescription: assertMessageLength(description) }),
          ...(color === null ? {} : { embedColor: assertHexColor(color) }),
        });
      }
      case 'card': {
        const backgroundUrl = context.interaction.options.getString('background_url');
        return applyUpdate(context, {
          cardEnabled: context.interaction.options.getBoolean('enabled', true),
          cardBackgroundUrl: backgroundUrl,
        });
      }
      case 'dm': {
        const message = context.interaction.options.getString('message');
        return applyUpdate(context, {
          dmEnabled: context.interaction.options.getBoolean('enabled', true),
          ...(message === null ? {} : { dmMessage: assertMessageLength(message) }),
        });
      }
      case 'test':
        return handleTest(context);
      default:
        throw new ValidationError(`أمر فرعي غير معروف: ${subcommand}`, {
          userMessage: 'الأمر الفرعي المطلوب غير معروف.',
        });
    }
  },
};
