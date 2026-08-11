import type { GuildMember, PrismaClient } from '@prisma/client';

/** مستودع سجلّ عضويات الأعضاء داخل الخوادم. */
export class MemberRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  /** تسجيل انضمام عضو (أو عودته) وإرجاع سجلّه المحدّث. */
  public async recordJoin(guildId: string, userId: string, username: string): Promise<GuildMember> {
    return this.prisma.guildMember.upsert({
      where: { guildId_userId: { guildId, userId } },
      create: { guildId, userId, username },
      update: {
        username,
        leftAt: null,
        lastJoinedAt: new Date(),
        joinCount: { increment: 1 },
      },
    });
  }

  public async recordLeave(guildId: string, userId: string): Promise<void> {
    await this.prisma.guildMember.updateMany({
      where: { guildId, userId },
      data: { leftAt: new Date() },
    });
  }

  /** عدد الأعضاء الحاليين حسب سجلّ قاعدة البيانات. */
  public async countActiveMembers(guildId: string): Promise<number> {
    return this.prisma.guildMember.count({ where: { guildId, leftAt: null } });
  }
}
