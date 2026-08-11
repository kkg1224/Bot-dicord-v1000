import {
  MessageFlags,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type GuildMember,
  type Interaction,
  type ModalSubmitInteraction,
  type RepliableInteraction,
} from 'discord.js';
import { PermissionDeniedError, RateLimitError, type Translator } from '@nexus/core';
import type { DiscordPermissionName, StaffRoleKey } from '@nexus/core';
import type { ServiceContainer } from './container.js';
import type { CommandRegistry } from './command-registry.js';
import { parseCustomId } from './component.js';
import { buildStatusEmbed } from './embeds.js';
import { describeErrorForUser, logHandledError } from './error-handler.js';

/** فترة الانتظار الافتراضية بين ضغطات الأزرار لكل مستخدم. */
const COMPONENT_COOLDOWN_MS = 2_000;

/**
 * موجّه التفاعلات: نقطة دخول واحدة لأوامر Slash والأزرار ونوافذ الإدخال،
 * ينفّذ فحوص الصلاحيات وفترات الانتظار ومعالجة الأخطاء مركزياً.
 */
export class InteractionRouter {
  public constructor(
    private readonly services: ServiceContainer,
    private readonly registry: CommandRegistry,
  ) {}

  /** استقبال أي تفاعل وتوجيهه إلى المعالج المناسب. */
  public async route(interaction: Interaction): Promise<void> {
    if (interaction.isChatInputCommand()) {
      await this.handleChatInputCommand(interaction);
      return;
    }
    if (interaction.isButton()) {
      await this.handleButton(interaction);
      return;
    }
    if (interaction.isModalSubmit()) {
      await this.handleModal(interaction);
    }
  }

  private async handleChatInputCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const command = this.registry.getCommand(interaction.commandName);
    if (command === undefined) {
      return;
    }

    const translator = await this.resolveTranslator(interaction);
    if (!interaction.inCachedGuild()) {
      await this.replyGuildOnly(interaction, translator);
      return;
    }

    try {
      await this.assertNotRateLimited(
        `command:${interaction.commandName}`,
        interaction.user.id,
        command.cooldownMs,
      );
      await this.assertPermissions(
        interaction.member,
        interaction.guild.members.me,
        command.requiredUserPermissions,
        command.requiredBotPermissions,
        command.staffRole,
        interaction.commandName,
      );

      await interaction.deferReply({ ephemeral: command.ephemeralReply });
      await command.execute({
        interaction,
        services: this.services,
        translator,
        guildId: interaction.guildId,
      });
    } catch (error) {
      await this.handleFailure(interaction, translator, error, {
        command: interaction.commandName,
      });
    }
  }

  private async handleButton(interaction: ButtonInteraction): Promise<void> {
    const { prefix, segments } = parseCustomId(interaction.customId);
    const handler = this.registry.getButton(prefix);
    if (handler === undefined) {
      return;
    }

    const translator = await this.resolveTranslator(interaction);
    if (!interaction.inCachedGuild()) {
      await this.replyGuildOnly(interaction, translator);
      return;
    }

    try {
      await this.assertNotRateLimited(
        `button:${prefix}`,
        interaction.user.id,
        COMPONENT_COOLDOWN_MS,
      );
      await this.assertPermissions(
        interaction.member,
        interaction.guild.members.me,
        handler.requiredUserPermissions,
        [],
        handler.staffRole,
        prefix,
      );

      if (handler.deferReply) {
        await interaction.deferReply({ ephemeral: handler.ephemeralReply });
      }
      await handler.handle({
        interaction,
        services: this.services,
        translator,
        guildId: interaction.guildId,
        segments,
      });
    } catch (error) {
      await this.handleFailure(interaction, translator, error, { component: prefix });
    }
  }

  private async handleModal(interaction: ModalSubmitInteraction): Promise<void> {
    const { prefix, segments } = parseCustomId(interaction.customId);
    const handler = this.registry.getModal(prefix);
    if (handler === undefined) {
      return;
    }

    const translator = await this.resolveTranslator(interaction);
    if (!interaction.inCachedGuild()) {
      await this.replyGuildOnly(interaction, translator);
      return;
    }

    try {
      await this.assertPermissions(
        interaction.member,
        interaction.guild.members.me,
        handler.requiredUserPermissions,
        [],
        handler.staffRole,
        prefix,
      );

      if (handler.deferReply) {
        await interaction.deferReply({ ephemeral: handler.ephemeralReply });
      }
      await handler.handle({
        interaction,
        services: this.services,
        translator,
        guildId: interaction.guildId,
        segments,
      });
    } catch (error) {
      await this.handleFailure(interaction, translator, error, { component: prefix });
    }
  }

  /** تحديد لغة الرد اعتماداً على إعدادات الخادم. */
  private async resolveTranslator(interaction: Interaction): Promise<Translator> {
    const locale = interaction.inGuild()
      ? await this.services.guildContext.getLocale(interaction.guildId)
      : this.services.config.DEFAULT_LOCALE;
    return this.services.translatorFor(locale);
  }

  private async replyGuildOnly(
    interaction: RepliableInteraction,
    translator: Translator,
  ): Promise<void> {
    await interaction.reply({
      embeds: [buildStatusEmbed('ERROR', translator.translate('common.error.guildOnly'))],
      flags: MessageFlags.Ephemeral,
    });
  }

  /** فحص فترة الانتظار الخاصة بالمستخدم لهذا التفاعل. */
  private async assertNotRateLimited(
    key: string,
    userId: string,
    cooldownMs: number,
  ): Promise<void> {
    const result = await this.services.cooldowns.consume(key, userId, cooldownMs);
    if (result.limited) {
      throw new RateLimitError('المستخدم ضمن فترة الانتظار', result.remainingMs);
    }
  }

  /** فحص صلاحيات المستخدم والبوت قبل التنفيذ. */
  private async assertPermissions(
    member: GuildMember,
    botMember: GuildMember | null,
    requiredUserPermissions: readonly DiscordPermissionName[],
    requiredBotPermissions: readonly DiscordPermissionName[],
    staffRole: StaffRoleKey | undefined,
    source: string,
  ): Promise<void> {
    const memberCheck = await this.services.permissions.checkMember(
      member,
      requiredUserPermissions,
      staffRole,
    );
    if (!memberCheck.allowed) {
      throw new PermissionDeniedError('صلاحيات المستخدم غير كافية', {
        userMessage: `لا تملك الصلاحية الكافية. الصلاحيات المطلوبة: ${memberCheck.missingPermissions.join('، ')}.`,
        context: { source },
      });
    }

    if (requiredBotPermissions.length === 0) {
      return;
    }
    const resolvedBotMember = botMember ?? (await member.guild.members.fetchMe());
    const botCheck = this.services.permissions.checkBot(resolvedBotMember, requiredBotPermissions);
    if (!botCheck.allowed) {
      throw new PermissionDeniedError('صلاحيات البوت غير كافية', {
        userMessage: `البوت لا يملك الصلاحيات التالية: ${botCheck.missingPermissions.join('، ')}.`,
        context: { source },
      });
    }
  }

  /** تسجيل الخطأ تقنياً وإبلاغ المستخدم برسالة مفهومة. */
  private async handleFailure(
    interaction: RepliableInteraction,
    translator: Translator,
    error: unknown,
    context: Readonly<Record<string, string>>,
  ): Promise<void> {
    logHandledError(this.services.logger, error, {
      ...context,
      guildId: interaction.guildId ?? 'dm',
      userId: interaction.user.id,
    });
    await this.replyWithError(interaction, describeErrorForUser(error, translator));
  }

  /** إرسال رسالة الخطأ للمستخدم مهما كانت حالة التفاعل. */
  private async replyWithError(
    interaction: RepliableInteraction,
    description: string,
  ): Promise<void> {
    const embed = buildStatusEmbed('ERROR', description);
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply({ embeds: [embed] });
        return;
      }
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    } catch (error) {
      logHandledError(this.services.logger, error, { stage: 'reply-error' });
    }
  }
}
