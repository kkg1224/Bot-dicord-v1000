import type { ModerationActionType, ModerationCase, PrismaClient } from '@prisma/client';

export interface ModerationCaseInput {
  readonly guildId: string;
  readonly type: ModerationActionType;
  readonly targetUserId: string;
  readonly targetTag?: string;
  readonly moderatorId: string;
  readonly moderatorTag?: string;
  readonly reason: string;
  readonly expiresAt?: Date;
}

export interface ModerationStatistics {
  readonly total: number;
  readonly warnings: number;
  readonly bans: number;
  readonly kicks: number;
  readonly timeouts: number;
}

/** مستودع حالات الإشراف. */
export class ModerationRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  /**
   * إنشاء حالة إشرافية برقم متسلسل داخل الخادم.
   * تُنفَّذ الزيادة والإنشاء داخل معاملة واحدة لمنع تكرار الأرقام.
   */
  public async createCase(input: ModerationCaseInput): Promise<ModerationCase> {
    return this.prisma.$transaction(async (transaction) => {
      const guild = await transaction.guild.update({
        where: { id: input.guildId },
        data: { caseCounter: { increment: 1 } },
        select: { caseCounter: true },
      });
      return transaction.moderationCase.create({
        data: {
          guildId: input.guildId,
          caseNumber: guild.caseCounter,
          type: input.type,
          targetUserId: input.targetUserId,
          targetTag: input.targetTag ?? null,
          moderatorId: input.moderatorId,
          moderatorTag: input.moderatorTag ?? null,
          reason: input.reason,
          expiresAt: input.expiresAt ?? null,
          active: input.expiresAt !== undefined,
        },
      });
    });
  }

  public async findByCaseNumber(
    guildId: string,
    caseNumber: number,
  ): Promise<ModerationCase | null> {
    return this.prisma.moderationCase.findUnique({
      where: { guildId_caseNumber: { guildId, caseNumber } },
    });
  }

  public async listByUser(
    guildId: string,
    targetUserId: string,
    types: readonly ModerationActionType[],
    limit: number,
  ): Promise<ModerationCase[]> {
    return this.prisma.moderationCase.findMany({
      where: {
        guildId,
        targetUserId,
        ...(types.length > 0 ? { type: { in: [...types] } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  public async listRecent(guildId: string, limit: number): Promise<ModerationCase[]> {
    return this.prisma.moderationCase.findMany({
      where: { guildId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /** جلب العقوبات المؤقتة المنتهية لإلغائها تلقائياً. */
  public async listExpiredActiveCases(limit: number): Promise<ModerationCase[]> {
    return this.prisma.moderationCase.findMany({
      where: { active: true, expiresAt: { not: null, lte: new Date() } },
      orderBy: { expiresAt: 'asc' },
      take: limit,
    });
  }

  public async deactivateCase(caseId: string): Promise<void> {
    await this.prisma.moderationCase.update({ where: { id: caseId }, data: { active: false } });
  }

  /** إحصائيات موجزة تُعرض في لوحة التحكم بعدد استعلامات محدود. */
  public async getStatistics(guildId: string): Promise<ModerationStatistics> {
    const grouped = await this.prisma.moderationCase.groupBy({
      by: ['type'],
      where: { guildId },
      _count: { _all: true },
    });
    const countOf = (type: ModerationActionType): number =>
      grouped.find((row) => row.type === type)?._count._all ?? 0;
    return {
      total: grouped.reduce((sum, row) => sum + row._count._all, 0),
      warnings: countOf('WARN'),
      bans: countOf('BAN') + countOf('TEMP_BAN'),
      kicks: countOf('KICK'),
      timeouts: countOf('TIMEOUT'),
    };
  }
}
