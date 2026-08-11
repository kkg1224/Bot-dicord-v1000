import { MessageFlags, type ChatInputCommandInteraction, type Interaction } from 'discord.js';
import { PermissionDeniedError, RateLimitError } from '@nexus/core';
import type { ServiceContainer } from './container.js';
import type { SlashCommand } from './command.js';
import type { CommandRegistry } from './command-registry.js';
import { buildStatusEmbed } from './embeds.js';
import { describeErrorForUser, logHandledError } from './error-handler.js';

/**
 * موجّه التفاعلات: نقطة دخول واحدة لكل أوامر Slash،
 * ينفّذ فحوص الصلاحيات وفترات الانتظار ومعالجة الأخطاء مركزياً.
 */
export class InteractionRouter {
  public constructor(
    private readonly services: ServiceContainer,
    private readonly registry: CommandRegistry,
  ) {}

  /** استقبال أي تفاعل وتوجيهه إن كان أمر Slash. */
  public async route(interaction: Interaction): Promise<void> {
    if (!interaction.isChatInputCommand()) {
      return;
    }
    await this.handleChatInputCommand(interaction);
  }

  private async handleChatInputCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    const command = this.registry.getCommand(interaction.commandName);
    if (command === undefined) {
      return;
    }

    const locale = interaction.inGuild()
      ? await this.services.guildContext.getLocale(interaction.guildId)
      : this.services.config.DEFAULT_LOCALE;
    const translator = this.services.translatorFor(locale);

    if (!interaction.inCachedGuild()) {
      await interaction.reply({
        embeds: [buildStatusEmbed('ERROR', translator.translate('common.error.guildOnly'))],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    try {
      await this.assertNotRateLimited(interaction, command.cooldownMs);
      await this.assertPermissions(interaction, command);

      await interaction.deferReply({ ephemeral: command.ephemeralReply });
      await command.execute({
        interaction,
        services: this.services,
        translator,
        guildId: interaction.guildId,
      });
    } catch (error) {
      logHandledError(this.services.logger, error, {
        command: interaction.commandName,
        guildId: interaction.guildId,
        userId: interaction.user.id,
      });
      await this.replyWithError(interaction, describeErrorForUser(error, translator));
    }
  }

  /** فحص فترة الانتظار الخاصة بالمستخدم لهذا الأمر. */
  private async assertNotRateLimited(
    interaction: ChatInputCommandInteraction,
    cooldownMs: number,
  ): Promise<void> {
    const result = await this.services.cooldowns.consume(
      interaction.commandName,
      interaction.user.id,
      cooldownMs,
    );
    if (result.limited) {
      throw new RateLimitError('المستخدم ضمن فترة الانتظار', result.remainingMs);
    }
  }

  /** فحص صلاحيات المستخدم والبوت قبل التنفيذ. */
  private async assertPermissions(
    interaction: ChatInputCommandInteraction<'cached'>,
    command: SlashCommand,
  ): Promise<void> {
    const memberCheck = await this.services.permissions.checkMember(
      interaction.member,
      command.requiredUserPermissions,
      command.staffRole,
    );
    if (!memberCheck.allowed) {
      throw new PermissionDeniedError('صلاحيات المستخدم غير كافية', {
        userMessage: `لا تملك الصلاحية الكافية. الصلاحيات المطلوبة: ${memberCheck.missingPermissions.join('، ')}.`,
        context: { command: interaction.commandName },
      });
    }

    const botMember = await interaction.guild.members.fetchMe();
    const botCheck = this.services.permissions.checkBot(botMember, command.requiredBotPermissions);
    if (!botCheck.allowed) {
      throw new PermissionDeniedError('صلاحيات البوت غير كافية', {
        userMessage: `البوت لا يملك الصلاحيات التالية: ${botCheck.missingPermissions.join('، ')}.`,
        context: { command: interaction.commandName },
      });
    }
  }

  /** إرسال رسالة الخطأ للمستخدم مهما كانت حالة التفاعل. */
  private async replyWithError(
    interaction: ChatInputCommandInteraction,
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
      logHandledError(this.services.logger, error, {
        stage: 'reply-error',
        command: interaction.commandName,
      });
    }
  }
}
