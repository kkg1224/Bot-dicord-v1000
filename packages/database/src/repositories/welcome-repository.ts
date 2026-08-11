import type { LeaveSettings, PrismaClient, WelcomeSettings } from '@prisma/client';

/** الحقول القابلة للتعديل في إعدادات الترحيب. */
export type WelcomeSettingsUpdate = Partial<
  Pick<
    WelcomeSettings,
    | 'enabled'
    | 'channelId'
    | 'messageContent'
    | 'useEmbed'
    | 'embedTitle'
    | 'embedDescription'
    | 'embedColor'
    | 'cardEnabled'
    | 'cardBackgroundUrl'
    | 'dmEnabled'
    | 'dmMessage'
  >
>;

/** الحقول القابلة للتعديل في إعدادات المغادرة. */
export type LeaveSettingsUpdate = Partial<
  Pick<LeaveSettings, 'enabled' | 'channelId' | 'messageContent' | 'useEmbed' | 'embedColor'>
>;

/** مستودع إعدادات الترحيب والمغادرة. */
export class WelcomeRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async getWelcomeSettings(guildId: string): Promise<WelcomeSettings> {
    return this.prisma.welcomeSettings.upsert({
      where: { guildId },
      create: { guildId },
      update: {},
    });
  }

  public async updateWelcomeSettings(
    guildId: string,
    data: WelcomeSettingsUpdate,
  ): Promise<WelcomeSettings> {
    return this.prisma.welcomeSettings.upsert({
      where: { guildId },
      create: { guildId, ...data },
      update: data,
    });
  }

  public async getLeaveSettings(guildId: string): Promise<LeaveSettings> {
    return this.prisma.leaveSettings.upsert({
      where: { guildId },
      create: { guildId },
      update: {},
    });
  }

  public async updateLeaveSettings(
    guildId: string,
    data: LeaveSettingsUpdate,
  ): Promise<LeaveSettings> {
    return this.prisma.leaveSettings.upsert({
      where: { guildId },
      create: { guildId, ...data },
      update: data,
    });
  }
}
