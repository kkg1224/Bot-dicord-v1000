import {
  ActionRowBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
} from 'discord.js';
import { ValidationError } from '@nexus/core';
import type { ButtonHandler, ModalHandler } from '../../../core/component.js';
import { buildCustomId } from '../../../core/component.js';
import { buildStatusEmbed } from '../../../core/embeds.js';
import { VERIFY_BUTTON_PREFIX, VERIFY_MODAL_PREFIX } from '../services/verification-service.js';
import { getVerificationService } from '../services/verification-service-registry.js';

/** زر بدء التحقّق: مباشر أو عبر كابتشا حسب الإعدادات. */
export const verificationStartButton: ButtonHandler = {
  customIdPrefix: VERIFY_BUTTON_PREFIX,
  requiredUserPermissions: [],
  ephemeralReply: true,
  deferReply: false,

  async handle(context): Promise<void> {
    const service = getVerificationService(context.services);
    const settings = await service.getSettings(context.guildId);
    if (!settings.enabled) {
      await context.interaction.reply({
        embeds: [
          buildStatusEmbed('WARNING', context.translator.translate('verification.disabled')),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const alreadyVerified = await context.services.repositories.verification.isVerified(
      context.guildId,
      context.interaction.user.id,
    );
    if (alreadyVerified) {
      await context.interaction.reply({
        embeds: [buildStatusEmbed('INFO', context.translator.translate('verification.already'))],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (settings.method === 'CAPTCHA') {
      const code = await service.issueCaptcha(context.guildId, context.interaction.user.id);
      const modal = new ModalBuilder()
        .setCustomId(buildCustomId(VERIFY_MODAL_PREFIX))
        .setTitle(context.translator.translate('verification.captcha.title'))
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder()
              .setCustomId('code')
              .setLabel(context.translator.translate('verification.captcha.prompt', { code }))
              .setStyle(TextInputStyle.Short)
              .setMinLength(code.length)
              .setMaxLength(code.length)
              .setRequired(true),
          ),
        );
      await context.interaction.showModal(modal);
      return;
    }

    await context.interaction.deferReply({ ephemeral: true });
    await service.completeVerification(context.interaction.member, settings);
    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('verification.success', {
            server: context.interaction.guild.name,
          }),
        ),
      ],
    });
  },
};

/** نافذة إدخال رمز الكابتشا. */
export const verificationCaptchaModal: ModalHandler = {
  customIdPrefix: VERIFY_MODAL_PREFIX,
  requiredUserPermissions: [],
  ephemeralReply: true,
  deferReply: true,

  async handle(context): Promise<void> {
    const service = getVerificationService(context.services);
    const settings = await service.getSettings(context.guildId);
    const result = await service.consumeCaptcha(
      context.guildId,
      context.interaction.user.id,
      context.interaction.fields.getTextInputValue('code'),
    );
    if (result === 'expired') {
      throw new ValidationError('انتهت صلاحية رمز الكابتشا', {
        userMessage: context.translator.translate('verification.captcha.expired'),
      });
    }
    if (result === 'invalid') {
      throw new ValidationError('رمز كابتشا غير صحيح', {
        userMessage: context.translator.translate('verification.captcha.wrong'),
      });
    }

    await service.completeVerification(context.interaction.member, settings);
    await context.interaction.editReply({
      embeds: [
        buildStatusEmbed(
          'SUCCESS',
          context.translator.translate('verification.success', {
            server: context.interaction.guild.name,
          }),
        ),
      ],
    });
  },
};
