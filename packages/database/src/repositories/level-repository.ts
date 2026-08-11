import type { LevelReward, LevelSettings, MemberLevel, PrismaClient } from '@prisma/client';

/** الحقول القابلة للتعديل في إعدادات المستويات. */
export type LevelSettingsUpdate = Partial<
  Pick<
    LevelSettings,
    | 'enabled'
    | 'minXpPerMessage'
    | 'maxXpPerMessage'
    | 'messageCooldownSeconds'
    | 'voiceXpPerMinute'
    | 'multiplierPercent'
    | 'announcementMode'
    | 'announcementChannelId'
    | 'announcementTemplate'
    | 'stackRewards'
    | 'ignoredChannelIds'
    | 'ignoredRoleIds'
  >
>;

/** نتيجة إضافة نقاط خبرة لعضو. */
export interface XpGrantResult {
  readonly record: MemberLevel;
  readonly previousLevel: number;
}

/** صف واحد في لوحة الصدارة. */
export interface LeaderboardEntry {
  readonly userId: string;
  readonly xp: number;
  readonly level: number;
  readonly rank: number;
}

/** مستودع نظام المستويات: الإعدادات والأرصدة ومكافآت الرتب. */
export class LevelRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async getSettings(guildId: string): Promise<LevelSettings> {
    return this.prisma.levelSettings.upsert({
      where: { guildId },
      create: { guildId },
      update: {},
    });
  }

  public async updateSettings(guildId: string, data: LevelSettingsUpdate): Promise<LevelSettings> {
    return this.prisma.levelSettings.upsert({
      where: { guildId },
      create: { guildId, ...data },
      update: data,
    });
  }

  public async getMember(guildId: string, userId: string): Promise<MemberLevel | null> {
    return this.prisma.memberLevel.findUnique({ where: { guildId_userId: { guildId, userId } } });
  }

  /**
   * إضافة نقاط خبرة وتحديث المستوى المحسوب.
   * تُنفَّذ داخل معاملة لضمان اتّساق القراءة والكتابة مع الرسائل المتزامنة.
   */
  public async addExperience(
    guildId: string,
    userId: string,
    amount: number,
    calculateLevel: (totalXp: number) => number,
    countMessage: boolean,
  ): Promise<XpGrantResult> {
    return this.prisma.$transaction(async (transaction) => {
      const existing = await transaction.memberLevel.upsert({
        where: { guildId_userId: { guildId, userId } },
        create: { guildId, userId },
        update: {},
      });

      const totalXp = existing.xp + amount;
      const nextLevel = calculateLevel(totalXp);
      const record = await transaction.memberLevel.update({
        where: { id: existing.id },
        data: {
          xp: totalXp,
          level: nextLevel,
          lastAwardedAt: new Date(),
          ...(countMessage ? { messageCount: { increment: 1 } } : {}),
        },
      });

      return { record, previousLevel: existing.level };
    });
  }

  /** إضافة دقائق نشاط صوتي مسجّلة للعضو. */
  public async addVoiceMinutes(
    guildId: string,
    userId: string,
    minutes: number,
  ): Promise<MemberLevel> {
    return this.prisma.memberLevel.upsert({
      where: { guildId_userId: { guildId, userId } },
      create: { guildId, userId, voiceMinutes: minutes },
      update: { voiceMinutes: { increment: minutes } },
    });
  }

  /** ضبط رصيد النقاط يدوياً (لأوامر الإدارة). */
  public async setExperience(
    guildId: string,
    userId: string,
    xp: number,
    level: number,
  ): Promise<MemberLevel> {
    return this.prisma.memberLevel.upsert({
      where: { guildId_userId: { guildId, userId } },
      create: { guildId, userId, xp, level },
      update: { xp, level },
    });
  }

  /** ترتيب العضو داخل الخادم (1 = الأعلى). */
  public async getRank(guildId: string, xp: number): Promise<number> {
    const higher = await this.prisma.memberLevel.count({ where: { guildId, xp: { gt: xp } } });
    return higher + 1;
  }

  public async getLeaderboard(guildId: string, limit: number): Promise<LeaderboardEntry[]> {
    const rows = await this.prisma.memberLevel.findMany({
      where: { guildId, xp: { gt: 0 } },
      orderBy: { xp: 'desc' },
      take: limit,
      select: { userId: true, xp: true, level: true },
    });
    return rows.map((row, index) => ({ ...row, rank: index + 1 }));
  }

  public async countRanked(guildId: string): Promise<number> {
    return this.prisma.memberLevel.count({ where: { guildId, xp: { gt: 0 } } });
  }

  public async resetGuild(guildId: string): Promise<number> {
    const result = await this.prisma.memberLevel.deleteMany({ where: { guildId } });
    return result.count;
  }

  public async listRewards(guildId: string): Promise<LevelReward[]> {
    return this.prisma.levelReward.findMany({ where: { guildId }, orderBy: { level: 'asc' } });
  }

  public async upsertReward(guildId: string, level: number, roleId: string): Promise<LevelReward> {
    return this.prisma.levelReward.upsert({
      where: { guildId_level: { guildId, level } },
      create: { guildId, level, roleId },
      update: { roleId },
    });
  }

  public async removeReward(guildId: string, level: number): Promise<boolean> {
    const result = await this.prisma.levelReward.deleteMany({ where: { guildId, level } });
    return result.count > 0;
  }
}
