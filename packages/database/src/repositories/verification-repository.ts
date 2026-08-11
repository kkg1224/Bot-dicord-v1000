import type { PrismaClient, VerificationRecord, VerificationSettings } from '@prisma/client';

/** الحقول القابلة للتعديل في إعدادات التحقّق. */
export type VerificationSettingsUpdate = Partial<
  Pick<
    VerificationSettings,
    | 'enabled'
    | 'method'
    | 'verifiedRoleId'
    | 'unverifiedRoleId'
    | 'channelId'
    | 'panelTitle'
    | 'panelDescription'
    | 'timeoutMinutes'
    | 'kickOnTimeout'
  >
>;

/** مستودع نظام التحقّق من الأعضاء. */
export class VerificationRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async getSettings(guildId: string): Promise<VerificationSettings> {
    return this.prisma.verificationSettings.upsert({
      where: { guildId },
      create: { guildId },
      update: {},
    });
  }

  public async updateSettings(
    guildId: string,
    data: VerificationSettingsUpdate,
  ): Promise<VerificationSettings> {
    return this.prisma.verificationSettings.upsert({
      where: { guildId },
      create: { guildId, ...data },
      update: data,
    });
  }

  /** تسجيل نجاح تحقّق عضو (idempotent). */
  public async markVerified(guildId: string, userId: string): Promise<VerificationRecord> {
    return this.prisma.verificationRecord.upsert({
      where: { guildId_userId: { guildId, userId } },
      create: { guildId, userId },
      update: {},
    });
  }

  public async isVerified(guildId: string, userId: string): Promise<boolean> {
    const count = await this.prisma.verificationRecord.count({ where: { guildId, userId } });
    return count > 0;
  }

  public async countVerified(guildId: string): Promise<number> {
    return this.prisma.verificationRecord.count({ where: { guildId } });
  }

  /** قائمة الخوادم المفعّل فيها طرد غير المتحقّقين بعد مهلة. */
  public async listGuildsWithTimeout(): Promise<VerificationSettings[]> {
    return this.prisma.verificationSettings.findMany({
      where: { enabled: true, kickOnTimeout: true, timeoutMinutes: { gt: 0 } },
    });
  }
}
