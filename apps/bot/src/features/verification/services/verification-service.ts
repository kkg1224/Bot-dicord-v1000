import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  type GuildMember,
} from 'discord.js';
import { buildCacheKey, ValidationError } from '@nexus/core';
import type { VerificationSettings } from '@nexus/database';
import type { ServiceContainer } from '../../../core/container.js';
import { buildCustomId } from '../../../core/component.js';
import { EMBED_COLORS } from '../../../core/embeds.js';

/** بادئات مكوّنات نظام التحقّق. */
export const VERIFY_BUTTON_PREFIX = 'verify-start';
export const VERIFY_MODAL_PREFIX = 'verify-captcha';

/** طول رمز الكابتشا. */
const CAPTCHA_LENGTH = 6;
/** الأحرف المستخدمة في الكابتشا (بلا أحرف متشابهة). */
const CAPTCHA_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** مدة صلاحية رمز الكابتشا. */
const CAPTCHA_TTL_MS = 5 * 60 * 1_000;
/** مساحة مفاتيح رموز الكابتشا في الكاش. */
const CAPTCHA_NAMESPACE = 'verification:captcha';

/** خدمة نظام التحقّق: اللوحة والكابتشا ومنح الرتب. */
export class VerificationService {
  public constructor(private readonly services: ServiceContainer) {}

  public async getSettings(guildId: string): Promise<VerificationSettings> {
    return this.services.repositories.verification.getSettings(guildId);
  }

  /** بناء لوحة التحقّق المنشورة في قناة الاستقبال. */
  public buildPanel(settings: VerificationSettings): {
    readonly embed: EmbedBuilder;
    readonly row: ActionRowBuilder<ButtonBuilder>;
  } {
    const embed = new EmbedBuilder()
      .setColor(EMBED_COLORS.INFO)
      .setTitle(settings.panelTitle)
      .setDescription(settings.panelDescription);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(buildCustomId(VERIFY_BUTTON_PREFIX))
        .setLabel('تحقّق')
        .setStyle(ButtonStyle.Success)
        .setEmoji('✅'),
    );
    return { embed, row };
  }

  /** توليد رمز كابتشا وحفظه مؤقتاً للعضو. */
  public async issueCaptcha(guildId: string, userId: string): Promise<string> {
    let code = '';
    for (let index = 0; index < CAPTCHA_LENGTH; index += 1) {
      const position = Math.floor(Math.random() * CAPTCHA_ALPHABET.length);
      code += CAPTCHA_ALPHABET.charAt(position);
    }
    await this.services.cache.set(
      buildCacheKey(CAPTCHA_NAMESPACE, guildId, userId),
      code,
      CAPTCHA_TTL_MS,
    );
    return code;
  }

  /** مطابقة الرمز المُدخل مع الرمز المحفوظ ثم استهلاكه. */
  public async consumeCaptcha(
    guildId: string,
    userId: string,
    value: string,
  ): Promise<'valid' | 'invalid' | 'expired'> {
    const key = buildCacheKey(CAPTCHA_NAMESPACE, guildId, userId);
    const stored = await this.services.cache.get<string>(key);
    if (stored === undefined) {
      return 'expired';
    }
    if (stored.toUpperCase() !== value.trim().toUpperCase()) {
      return 'invalid';
    }
    await this.services.cache.delete(key);
    return 'valid';
  }

  /**
   * إتمام التحقّق: منح رتبة التحقّق وسحب رتبة غير المتحقّق وتسجيل الحدث.
   * يفشل بوضوح إذا كانت الرتب مفقودة أو أعلى من رتبة البوت.
   */
  public async completeVerification(
    member: GuildMember,
    settings: VerificationSettings,
  ): Promise<void> {
    if (settings.verifiedRoleId === null) {
      throw new ValidationError('رتبة التحقّق غير محدّدة', {
        userMessage: 'رتبة التحقّق المُعدّة غير موجودة، راجع إدارة الخادم.',
      });
    }
    const role = await member.guild.roles.fetch(settings.verifiedRoleId).catch(() => null);
    if (role === null) {
      throw new ValidationError('رتبة التحقّق غير موجودة', {
        userMessage: 'رتبة التحقّق المُعدّة غير موجودة، راجع إدارة الخادم.',
      });
    }
    const botMember = await member.guild.members.fetchMe();
    if (botMember.roles.highest.comparePositionTo(role) <= 0) {
      throw new ValidationError('رتبة البوت أدنى من رتبة التحقّق', {
        userMessage: 'رتبة البوت أدنى من رتبة التحقّق، راجع ترتيب الرتب.',
      });
    }

    await member.roles.add(role, 'إتمام التحقّق من العضوية');
    if (settings.unverifiedRoleId !== null && member.roles.cache.has(settings.unverifiedRoleId)) {
      await member.roles.remove(settings.unverifiedRoleId, 'إتمام التحقّق من العضوية');
    }
    await this.services.repositories.verification.markVerified(member.guild.id, member.id);
  }
}
