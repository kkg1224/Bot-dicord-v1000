import { PermissionDeniedError } from '@nexus/core';
import type { GuildMember } from 'discord.js';

/**
 * التحقق من تسلسل الرتب قبل تنفيذ إجراء إشرافي:
 * يمنع استهداف النفس، والبوت، ومن رتبته أعلى من المشرف أو البوت.
 */
export function assertCanModerate(actor: GuildMember, target: GuildMember): void {
  if (actor.id === target.id) {
    throw new PermissionDeniedError('محاولة تنفيذ إجراء على النفس', {
      userMessage: 'لا يمكنك تنفيذ هذا الإجراء على نفسك.',
    });
  }
  if (target.id === target.client.user.id) {
    throw new PermissionDeniedError('محاولة تنفيذ إجراء على البوت', {
      userMessage: 'لا يمكن تنفيذ هذا الإجراء على البوت.',
    });
  }
  if (target.id === target.guild.ownerId) {
    throw new PermissionDeniedError('محاولة تنفيذ إجراء على مالك الخادم', {
      userMessage: 'لا يمكن تنفيذ هذا الإجراء على مالك الخادم.',
    });
  }
  const isActorOwner = actor.id === actor.guild.ownerId;
  if (!isActorOwner && actor.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
    throw new PermissionDeniedError('رتبة الهدف أعلى من رتبة المشرف', {
      userMessage: 'لا يمكنك تنفيذ الإجراء على عضو رتبته أعلى من رتبتك أو مساوية لها.',
    });
  }
  const botMember = target.guild.members.me;
  if (botMember !== null && botMember.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
    throw new PermissionDeniedError('رتبة الهدف أعلى من رتبة البوت', {
      userMessage: 'رتبة العضو أعلى من رتبة البوت، لذا لا يمكن تنفيذ الإجراء.',
    });
  }
}

/** محاولة إرسال رسالة خاصة دون إفشال العملية عند إغلاق الخاص. */
export async function trySendDirectMessage(member: GuildMember, content: string): Promise<boolean> {
  try {
    await member.send({ content });
    return true;
  } catch {
    return false;
  }
}
