import { EmbedBuilder, type Guild, type GuildMember, type User } from 'discord.js';
import { formatDurationArabic, type Translator } from '@nexus/core';
import type { ModerationActionType, ModerationCase } from '@nexus/database';
import type { ServiceContainer } from '../../../core/container.js';
import { EMBED_COLORS } from '../../../core/embeds.js';
import { trySendDirectMessage } from '../../../shared/discord-utils.js';

/** تسميات عربية لأنواع الإجراءات الإشرافية. */
export const ACTION_LABELS_AR: Readonly<Record<ModerationActionType, string>> = {
  WARN: 'تحذير',
  KICK: 'طرد',
  BAN: 'حظر',
  TEMP_BAN: 'حظر مؤقّت',
  UNBAN: 'رفع حظر',
  TIMEOUT: 'إسكات',
  TIMEOUT_REMOVE: 'رفع إسكات',
  CLEAR: 'حذف رسائل',
};

/** لون الرسالة المضمّنة حسب شدّة الإجراء. */
function colorForAction(type: ModerationActionType): number {
  switch (type) {
    case 'UNBAN':
    case 'TIMEOUT_REMOVE':
      return EMBED_COLORS.SUCCESS;
    case 'WARN':
    case 'CLEAR':
      return EMBED_COLORS.WARNING;
    default:
      return EMBED_COLORS.ERROR;
  }
}

export interface ModerationActionInput {
  readonly guild: Guild;
  readonly type: ModerationActionType;
  readonly target: User;
  readonly moderator: User;
  readonly reason: string;
  readonly durationMs?: number;
  /** إبلاغ العضو برسالة خاصة قبل تنفيذ الإجراء. */
  readonly notifyTarget: boolean;
  readonly targetMember?: GuildMember | null;
}

/**
 * خدمة الإشراف: تُوحّد تسجيل الحالات وإرسال السجلات وإشعار العضو،
 * فلا يتكرّر هذا المنطق في كل أمر.
 */
export class ModerationService {
  public constructor(private readonly services: ServiceContainer) {}

  /** تسجيل الإجراء ثم إشعار العضو وإرسال السجلّ. */
  public async record(
    input: ModerationActionInput,
    translator: Translator,
  ): Promise<ModerationCase> {
    const expiresAt =
      input.durationMs === undefined ? undefined : new Date(Date.now() + input.durationMs);

    const moderationCase = await this.services.repositories.moderation.createCase({
      guildId: input.guild.id,
      type: input.type,
      targetUserId: input.target.id,
      targetTag: input.target.tag,
      moderatorId: input.moderator.id,
      moderatorTag: input.moderator.tag,
      reason: input.reason,
      ...(expiresAt === undefined ? {} : { expiresAt }),
    });

    if (input.notifyTarget && input.targetMember !== undefined && input.targetMember !== null) {
      await trySendDirectMessage(
        input.targetMember,
        `${translator.translate('moderation.dm.notice', {
          action: ACTION_LABELS_AR[input.type],
          guild: input.guild.name,
        })}\n${translator.translate('common.label.reason')}: ${input.reason}`,
      );
    }

    await this.services.auditLog.dispatch(
      input.guild,
      'moderation',
      this.buildLogEmbed(input, moderationCase, translator),
    );
    return moderationCase;
  }

  private buildLogEmbed(
    input: ModerationActionInput,
    moderationCase: ModerationCase,
    translator: Translator,
  ): EmbedBuilder {
    const embed = new EmbedBuilder()
      .setColor(colorForAction(input.type))
      .setTitle(
        `${ACTION_LABELS_AR[input.type]} — ${translator.translate('common.label.case')} #${moderationCase.caseNumber}`,
      )
      .addFields(
        {
          name: translator.translate('common.label.member'),
          value: `${input.target.tag} (<@${input.target.id}>)`,
          inline: true,
        },
        {
          name: translator.translate('common.label.moderator'),
          value: `${input.moderator.tag} (<@${input.moderator.id}>)`,
          inline: true,
        },
        {
          name: translator.translate('common.label.duration'),
          value:
            input.durationMs === undefined
              ? translator.translate('common.value.permanent')
              : formatDurationArabic(input.durationMs),
          inline: true,
        },
        { name: translator.translate('common.label.reason'), value: input.reason },
      )
      .setTimestamp(moderationCase.createdAt);
    return embed;
  }
}
