import type { AntiRaidSettings, PrismaClient, ProtectionIncident } from '@prisma/client';
import type { AntiRaidAction } from '@prisma/client';

export type AntiRaidSettingsUpdate = Partial<
  Pick<
    AntiRaidSettings,
    | 'enabled'
    | 'joinThreshold'
    | 'intervalSeconds'
    | 'action'
    | 'punishmentDurationMinutes'
    | 'minimumAccountAgeDays'
    | 'alertChannelId'
    | 'lockdownEnabled'
    | 'lockdownActive'
    | 'lockdownUntil'
  >
>;

export interface ProtectionIncidentInput {
  readonly guildId: string;
  readonly memberCount: number;
  readonly actionTaken: AntiRaidAction;
  readonly affectedUserIds: readonly string[];
  readonly notes?: string;
}

/** مستودع إعدادات الحماية وحوادثها. */
export class AntiRaidRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async getSettings(guildId: string): Promise<AntiRaidSettings> {
    return this.prisma.antiRaidSettings.upsert({
      where: { guildId },
      create: { guildId },
      update: {},
    });
  }

  public async updateSettings(
    guildId: string,
    data: AntiRaidSettingsUpdate,
  ): Promise<AntiRaidSettings> {
    return this.prisma.antiRaidSettings.upsert({
      where: { guildId },
      create: { guildId, ...data },
      update: data,
    });
  }

  public async recordIncident(input: ProtectionIncidentInput): Promise<ProtectionIncident> {
    return this.prisma.protectionIncident.create({
      data: {
        guildId: input.guildId,
        memberCount: input.memberCount,
        actionTaken: input.actionTaken,
        affectedUserIds: [...input.affectedUserIds],
        notes: input.notes ?? null,
      },
    });
  }

  public async listRecentIncidents(guildId: string, limit: number): Promise<ProtectionIncident[]> {
    return this.prisma.protectionIncident.findMany({
      where: { guildId },
      orderBy: { detectedAt: 'desc' },
      take: limit,
    });
  }
}
