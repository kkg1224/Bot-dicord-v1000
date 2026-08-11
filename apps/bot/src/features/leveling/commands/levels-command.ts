import { SlashCommandBuilder } from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { LevelAnnouncementMode } from '@nexus/database';
import type { CommandContext, SlashCommand } from '../../../core/command.js';
import { buildInfoEmbed, buildStatusEmbed } from '../../../core/embeds.js';
import { calculateLevel } from '../services/level-formula.js';
import { getLevelService } from '../services/level-service-registry.js';

const MAX_XP_PER_MESSAGE = 500;
const MAX_COOLDOWN_SECONDS = 3_600;
const MAX_VOICE_XP = 100;
const MAX_MULTIPLIER_PERCENT = 500;
const MAX_LEVEL = 500;
const MAX_XP_VALUE = 10_000_000;
const MAX_TEMPLATE_LENGTH = 400;

const builder = new SlashCommandBuilder()
  .setName('levels')
  .setDescription('إدارة نظام المستويات')
  .addSubcommand((subcommand) =>
    subcommand
      .setName('toggle')
      .setDescription('تفعيل أو تعطيل نظام المستويات')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('الحالة المطلوبة').setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('rates')
      .setDescription('ضبط معدّلات اكتساب النقاط')
      .addIntegerOption((option) =>
        option
          .setName('min')
          .setDescription('أقل نقاط للرسالة')
          .setMinValue(1)
          .setMaxValue(MAX_XP_PER_MESSAGE),
      )
      .addIntegerOption((option) =>
        option
          .setName('max')
          .setDescription('أعلى نقاط للرسالة')
          .setMinValue(1)
          .setMaxValue(MAX_XP_PER_MESSAGE),
      )
      .addIntegerOption((option) =>
        option
          .setName('cooldown')
          .setDescription('فترة الانتظار بين الرسائل بالثواني')
          .setMinValue(0)
          .setMaxValue(MAX_COOLDOWN_SECONDS),
      )
      .addIntegerOption((option) =>
        option
          .setName('voice')
          .setDescription('نقاط كل دقيقة صوتية (0 للتعطيل)')
          .setMinValue(0)
          .setMaxValue(MAX_VOICE_XP),
      )
      .addIntegerOption((option) =>
        option
          .setName('multiplier')
          .setDescription('نسبة المضاعِف المئوية')
          .setMinValue(10)
          .setMaxValue(MAX_MULTIPLIER_PERCENT),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('announce')
      .setDescription('ضبط إعلان الارتقاء')
      .addStringOption((option) =>
        option
          .setName('mode')
          .setDescription('مكان الإعلان')
          .addChoices(
            { name: 'معطّل', value: 'DISABLED' },
            { name: 'قناة الرسالة', value: 'CURRENT_CHANNEL' },
            { name: 'قناة مخصّصة', value: 'DEDICATED_CHANNEL' },
            { name: 'رسالة خاصة', value: 'DIRECT_MESSAGE' },
          ),
      )
      .addChannelOption((option) =>
        option.setName('channel').setDescription('القناة المخصّصة للإعلان'),
      )
      .addStringOption((option) =>
        option
          .setName('template')
          .setDescription('نص الإعلان، يدعم {user} و{level}')
          .setMaxLength(MAX_TEMPLATE_LENGTH),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('stack')
      .setDescription('تراكم مكافآت الرتب أو الاحتفاظ بالأعلى فقط')
      .addBooleanOption((option) =>
        option.setName('enabled').setDescription('تفعيل التراكم').setRequired(true),
      ),
  )
  .addSubcommandGroup((group) =>
    group
      .setName('reward')
      .setDescription('إدارة مكافآت الرتب')
      .addSubcommand((subcommand) =>
        subcommand
          .setName('add')
          .setDescription('ربط رتبة بمستوى')
          .addIntegerOption((option) =>
            option
              .setName('level')
              .setDescription('المستوى المطلوب')
              .setMinValue(1)
              .setMaxValue(MAX_LEVEL)
              .setRequired(true),
          )
          .addRoleOption((option) =>
            option.setName('role').setDescription('الرتبة الممنوحة').setRequired(true),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand
          .setName('remove')
          .setDescription('إزالة مكافأة مستوى')
          .addIntegerOption((option) =>
            option
              .setName('level')
              .setDescription('المستوى المطلوب')
              .setMinValue(1)
              .setMaxValue(MAX_LEVEL)
              .setRequired(true),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand.setName('list').setDescription('عرض مكافآت الرتب المُعدّة'),
      ),
  )
  .addSubcommandGroup((group) =>
    group
      .setName('xp')
      .setDescription('تعديل أرصدة النقاط')
      .addSubcommand((subcommand) =>
        subcommand
          .setName('set')
          .setDescription('ضبط رصيد عضو')
          .addUserOption((option) =>
            option.setName('member').setDescription('العضو المستهدف').setRequired(true),
          )
          .addIntegerOption((option) =>
            option
              .setName('amount')
              .setDescription('الرصيد الجديد')
              .setMinValue(0)
              .setMaxValue(MAX_XP_VALUE)
              .setRequired(true),
          ),
      )
      .addSubcommand((subcommand) =>
        subcommand
          .setName('add')
          .setDescription('إضافة نقاط لعضو')
          .addUserOption((option) =>
            option.setName('member').setDescription('العضو المستهدف').setRequired(true),
          )
          .addIntegerOption((option) =>
            option
              .setName('amount')
              .setDescription('عدد النقاط المضافة')
              .setMinValue(1)
              .setMaxValue(MAX_XP_VALUE)
              .setRequired(true),
          ),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName('reset')
      .setDescription('حذف كل أرصدة النقاط في الخادم')
      .addBooleanOption((option) =>
        option.setName('confirm').setDescription('تأكيد الحذف النهائي').setRequired(true),
      ),
  );

/** أمر إدارة نظام المستويات. */
export const levelsCommand: SlashCommand = {
  builder,
  cooldownMs: 3_000,
  requiredUserPermissions: ['ManageGuild'],
  requiredBotPermissions: ['ManageRoles'],
  staffRole: 'CONFIG_MANAGER',
  ephemeralReply: true,

  async execute(context: CommandContext): Promise<void> {
    const group = context.interaction.options.getSubcommandGroup(false);
    if (group === 'reward') {
      await handleRewardGroup(context);
      return;
    }
    if (group === 'xp') {
      await handleExperienceGroup(context);
      return;
    }
    await handleRootSubcommand(context);
  },
};

/** الأوامر الفرعية المباشرة (تفعيل، معدّلات، إعلان، تراكم، تصفير). */
async function handleRootSubcommand(context: CommandContext): Promise<void> {
  const repository = context.services.repositories.levels;
  const service = getLevelService(context.services);
  const subcommand = context.interaction.options.getSubcommand(true);

  switch (subcommand) {
    case 'toggle': {
      const enabled = context.interaction.options.getBoolean('enabled', true);
      await repository.updateSettings(context.guildId, { enabled });
      break;
    }
    case 'rates': {
      const settings = await repository.getSettings(context.guildId);
      const minimum = context.interaction.options.getInteger('min') ?? settings.minXpPerMessage;
      const maximum = context.interaction.options.getInteger('max') ?? settings.maxXpPerMessage;
      if (minimum > maximum) {
        throw new ValidationError('الحد الأدنى للنقاط أكبر من الحد الأعلى', {
          userMessage: 'الحد الأدنى للنقاط يجب ألّا يتجاوز الحد الأعلى.',
        });
      }
      await repository.updateSettings(context.guildId, {
        minXpPerMessage: minimum,
        maxXpPerMessage: maximum,
        messageCooldownSeconds:
          context.interaction.options.getInteger('cooldown') ?? settings.messageCooldownSeconds,
        voiceXpPerMinute:
          context.interaction.options.getInteger('voice') ?? settings.voiceXpPerMinute,
        multiplierPercent:
          context.interaction.options.getInteger('multiplier') ?? settings.multiplierPercent,
      });
      break;
    }
    case 'announce': {
      const settings = await repository.getSettings(context.guildId);
      const mode = (context.interaction.options.getString('mode') ??
        settings.announcementMode) as LevelAnnouncementMode;
      const channel = context.interaction.options.getChannel('channel');
      if (
        mode === 'DEDICATED_CHANNEL' &&
        channel === null &&
        settings.announcementChannelId === null
      ) {
        throw new ValidationError('قناة الإعلان غير محدّدة', {
          userMessage: 'اختر قناة الإعلان عند استخدام وضع القناة المخصّصة.',
        });
      }
      await repository.updateSettings(context.guildId, {
        announcementMode: mode,
        announcementChannelId: channel === null ? settings.announcementChannelId : channel.id,
        announcementTemplate:
          context.interaction.options.getString('template') ?? settings.announcementTemplate,
      });
      break;
    }
    case 'stack': {
      await repository.updateSettings(context.guildId, {
        stackRewards: context.interaction.options.getBoolean('enabled', true),
      });
      break;
    }
    case 'reset': {
      if (!context.interaction.options.getBoolean('confirm', true)) {
        throw new ValidationError('لم يؤكَّد التصفير', {
          userMessage: 'لم يتم التأكيد، فلن يُحذف أي رصيد.',
        });
      }
      const removed = await repository.resetGuild(context.guildId);
      await service.invalidateSettings(context.guildId);
      await context.interaction.editReply({
        embeds: [
          buildStatusEmbed(
            'SUCCESS',
            context.translator.translate('leveling.reset.done', { count: String(removed) }),
          ),
        ],
      });
      return;
    }
    default:
      throw new ValidationError(`أمر فرعي غير معروف: ${subcommand}`);
  }

  await service.invalidateSettings(context.guildId);
  await context.interaction.editReply({
    embeds: [
      buildStatusEmbed('SUCCESS', context.translator.translate('leveling.settings.updated')),
    ],
  });
}

/** مجموعة أوامر مكافآت الرتب. */
async function handleRewardGroup(context: CommandContext): Promise<void> {
  const repository = context.services.repositories.levels;
  const subcommand = context.interaction.options.getSubcommand(true);

  switch (subcommand) {
    case 'add': {
      const level = context.interaction.options.getInteger('level', true);
      const role = context.interaction.options.getRole('role', true);
      if (role.id === context.guildId) {
        throw new ValidationError('لا يمكن استخدام رتبة @everyone', {
          userMessage: 'لا يمكن استخدام رتبة @everyone كمكافأة.',
        });
      }
      const botMember = await context.interaction.guild.members.fetchMe();
      if (botMember.roles.highest.comparePositionTo(role.id) <= 0) {
        throw new ValidationError('رتبة البوت أدنى من رتبة المكافأة', {
          userMessage: 'رتبة البوت يجب أن تكون أعلى من رتبة المكافأة.',
        });
      }
      await repository.upsertReward(context.guildId, level, role.id);
      await context.interaction.editReply({
        embeds: [
          buildStatusEmbed(
            'SUCCESS',
            context.translator.translate('leveling.reward.added', {
              role: `<@&${role.id}>`,
              level: String(level),
            }),
          ),
        ],
      });
      return;
    }
    case 'remove': {
      const level = context.interaction.options.getInteger('level', true);
      const removed = await repository.removeReward(context.guildId, level);
      await context.interaction.editReply({
        embeds: [
          removed
            ? buildStatusEmbed(
                'SUCCESS',
                context.translator.translate('leveling.reward.removed', { level: String(level) }),
              )
            : buildStatusEmbed('WARNING', context.translator.translate('leveling.reward.missing')),
        ],
      });
      return;
    }
    case 'list': {
      const rewards = await repository.listRewards(context.guildId);
      const description =
        rewards.length === 0
          ? context.translator.translate('leveling.reward.empty')
          : rewards.map((reward) => `المستوى ${reward.level} → <@&${reward.roleId}>`).join('\n');
      await context.interaction.editReply({
        embeds: [
          buildInfoEmbed(context.translator.translate('leveling.reward.listTitle'), description),
        ],
        allowedMentions: { parse: [] },
      });
      return;
    }
    default:
      throw new ValidationError(`أمر فرعي غير معروف: ${subcommand}`);
  }
}

/** مجموعة أوامر تعديل الأرصدة. */
async function handleExperienceGroup(context: CommandContext): Promise<void> {
  const repository = context.services.repositories.levels;
  const subcommand = context.interaction.options.getSubcommand(true);
  const targetUser = context.interaction.options.getUser('member', true);
  if (targetUser.bot) {
    throw new ValidationError('لا تُحتسب نقاط للبوتات', {
      userMessage: 'لا يمكن منح نقاط للبوتات.',
    });
  }
  const amount = context.interaction.options.getInteger('amount', true);

  const existing = await repository.getMember(context.guildId, targetUser.id);
  const nextXp =
    subcommand === 'set' ? amount : Math.min(MAX_XP_VALUE, (existing?.xp ?? 0) + amount);
  const nextLevel = calculateLevel(nextXp);
  await repository.setExperience(context.guildId, targetUser.id, nextXp, nextLevel);

  const member = await context.interaction.guild.members.fetch(targetUser.id).catch(() => null);
  if (member !== null) {
    const settings = await repository.getSettings(context.guildId);
    await getLevelService(context.services).applyRewards(member, settings, nextLevel);
  }

  await context.interaction.editReply({
    embeds: [
      buildStatusEmbed(
        'SUCCESS',
        context.translator.translate('leveling.xp.updated', {
          user: `<@${targetUser.id}>`,
          xp: String(nextXp),
          level: String(nextLevel),
        }),
      ),
    ],
    allowedMentions: { parse: [] },
  });
}
