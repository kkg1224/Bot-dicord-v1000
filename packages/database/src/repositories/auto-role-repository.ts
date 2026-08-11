import type { AutoRole, AutoRoleTarget, PrismaClient } from '@prisma/client';

export interface AutoRoleInput {
  readonly guildId: string;
  readonly roleId: string;
  readonly target: AutoRoleTarget;
  readonly delaySeconds: number;
}

/** مستودع الرتب التلقائية الممنوحة عند الانضمام. */
export class AutoRoleRepository {
  public constructor(private readonly prisma: PrismaClient) {}

  public async list(guildId: string): Promise<AutoRole[]> {
    return this.prisma.autoRole.findMany({
      where: { guildId },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** إضافة رتبة أو تحديث إعدادها إن كانت موجودة. */
  public async upsert(input: AutoRoleInput): Promise<AutoRole> {
    return this.prisma.autoRole.upsert({
      where: { guildId_roleId: { guildId: input.guildId, roleId: input.roleId } },
      create: {
        guildId: input.guildId,
        roleId: input.roleId,
        target: input.target,
        delaySeconds: input.delaySeconds,
      },
      update: { target: input.target, delaySeconds: input.delaySeconds },
    });
  }

  /** إزالة رتبة؛ تُعيد true عند وجودها فعلاً. */
  public async remove(guildId: string, roleId: string): Promise<boolean> {
    const result = await this.prisma.autoRole.deleteMany({ where: { guildId, roleId } });
    return result.count > 0;
  }

  public async exists(guildId: string, roleId: string): Promise<boolean> {
    const count = await this.prisma.autoRole.count({ where: { guildId, roleId } });
    return count > 0;
  }
}
