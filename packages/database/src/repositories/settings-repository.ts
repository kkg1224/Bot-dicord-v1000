import type { LogSettings, PrismaClient, StaffRoleKey, StaffRoleMapping } from '@prisma/client';

export type LogSettingsUpdate = Partial<
  Pick<
    LogSettings,
    | 'moderationChannelId'
    | 'protectionChannelId'
    | 'memberChannelId'
    | 'messageChannelId'
    | 'serverChannelId'
    | 'voiceChannelId'
    | 'logMessageEvents'
    | 'logMemberEvents'
    | 'logServerEvents'
    | 'logVoiceEvents'
    | 'contentFreeMode'
  >
>;

/** مستودع إعدادات السجلات والرتب الوظيفية. */
export class SettingsRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async getLogSettings(guildId: string): Promise<LogSettings> {
    return this.prisma.logSettings.upsert({
      where: { guildId },
      create: { guildId },
      update: {},
    });
  }

  public async updateLogSettings(guildId: string, data: LogSettingsUpdate): Promise<LogSettings> {
    return this.prisma.logSettings.upsert({
      where: { guildId },
      create: { guildId, ...data },
      update: data,
    });
  }

  public async listStaffRoles(guildId: string): Promise<StaffRoleMapping[]> {
    return this.prisma.staffRoleMapping.findMany({ where: { guildId } });
  }

  public async setStaffRole(
    guildId: string,
    key: StaffRoleKey,
    roleId: string,
  ): Promise<StaffRoleMapping> {
    return this.prisma.staffRoleMapping.upsert({
      where: { guildId_key: { guildId, key } },
      create: { guildId, key, roleId },
      update: { roleId },
    });
  }

  public async removeStaffRole(guildId: string, key: StaffRoleKey): Promise<boolean> {
    const result = await this.prisma.staffRoleMapping.deleteMany({ where: { guildId, key } });
    return result.count > 0;
  }
}
