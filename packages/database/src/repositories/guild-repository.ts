import type { Guild, Locale, PrismaClient } from '@prisma/client';

export interface GuildIdentity {
  readonly id: string;
  readonly name: string;
  readonly iconHash?: string | null;
}

/** مستودع بيانات الخوادم: إنشاؤها وتحديثها ودورة حياتها. */
export class GuildRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  /**
   * ضمان وجود سجل الخادم مع كل جداول الإعدادات المرتبطة به.
   * تُنشأ الإعدادات بقيمها الافتراضية مرّة واحدة فقط.
   */
  public async ensureGuild(identity: GuildIdentity): Promise<Guild> {
    return this.prisma.guild.upsert({
      where: { id: identity.id },
      create: {
        id: identity.id,
        name: identity.name,
        iconHash: identity.iconHash ?? null,
        isActive: true,
        welcomeSettings: { create: {} },
        leaveSettings: { create: {} },
        antiRaidSettings: { create: {} },
        logSettings: { create: {} },
      },
      update: {
        name: identity.name,
        iconHash: identity.iconHash ?? null,
        isActive: true,
        removedAt: null,
      },
    });
  }

  public async findById(guildId: string): Promise<Guild | null> {
    return this.prisma.guild.findUnique({ where: { id: guildId } });
  }

  public async setLocale(guildId: string, locale: Locale): Promise<Guild> {
    return this.prisma.guild.update({ where: { id: guildId }, data: { locale } });
  }

  /** تعليم الخادم كغير نشط عند إخراج البوت منه (مع الاحتفاظ بالبيانات مؤقتاً). */
  public async markRemoved(guildId: string): Promise<void> {
    await this.prisma.guild.updateMany({
      where: { id: guildId },
      data: { isActive: false, removedAt: new Date() },
    });
  }

  /** جلب الخوادم النشطة من بين قائمة معرّفات (تُستخدم في لوحة التحكم). */
  public async listActiveByIds(guildIds: readonly string[]): Promise<Guild[]> {
    if (guildIds.length === 0) {
      return [];
    }
    return this.prisma.guild.findMany({
      where: { id: { in: [...guildIds] }, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  /**
   * حذف بيانات الخوادم التي تجاوزت مهلة السماح بعد إخراج البوت.
   * يعيد عدد الخوادم المحذوفة.
   */
  public async purgeInactiveGuilds(gracePeriodDays: number): Promise<number> {
    const threshold = new Date(Date.now() - gracePeriodDays * 86_400_000);
    const result = await this.prisma.guild.deleteMany({
      where: { isActive: false, removedAt: { lte: threshold } },
    });
    return result.count;
  }
}
