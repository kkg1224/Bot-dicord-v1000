import type { GuildMember } from 'discord.js';
import {
  DISCORD_PERMISSION_LABELS_AR,
  buildCacheKey,
  CACHE_TTL,
  findMissingPermissions,
  type CacheStore,
  type DiscordPermissionName,
  type StaffRoleKey,
} from '@nexus/core';
import type { SettingsRepository } from '@nexus/database';

export interface PermissionCheckResult {
  readonly allowed: boolean;
  /** الصلاحيات الناقصة بالعربية لعرضها في رسالة الخطأ. */
  readonly missingPermissions: readonly string[];
}

/**
 * النظام المركزي للصلاحيات:
 * يجمع بين صلاحيات ديسكورد الأصلية والرتب الوظيفية المُعرّفة في لوحة التحكم.
 */
export class PermissionManager {
  private static readonly CACHE_NAMESPACE = 'staff-roles';

  public constructor(
    private readonly settings: SettingsRepository,
    private readonly cache: CacheStore,
  ) {}

  /** التحقق من صلاحيات المستخدم مع اعتبار الرتبة الوظيفية بديلاً. */
  public async checkMember(
    member: GuildMember,
    requiredPermissions: readonly DiscordPermissionName[],
    staffRole?: StaffRoleKey,
  ): Promise<PermissionCheckResult> {
    if (member.permissions.has('Administrator')) {
      return { allowed: true, missingPermissions: [] };
    }
    if (staffRole !== undefined && (await this.hasStaffRole(member, staffRole))) {
      return { allowed: true, missingPermissions: [] };
    }
    const missing = findMissingPermissions(member.permissions.bitfield, requiredPermissions);
    return {
      allowed: missing.length === 0,
      missingPermissions: missing.map((permission) => DISCORD_PERMISSION_LABELS_AR[permission]),
    };
  }

  /** التحقق من صلاحيات البوت نفسه داخل الخادم. */
  public checkBot(
    botMember: GuildMember,
    requiredPermissions: readonly DiscordPermissionName[],
  ): PermissionCheckResult {
    const missing = findMissingPermissions(botMember.permissions.bitfield, requiredPermissions);
    return {
      allowed: missing.length === 0,
      missingPermissions: missing.map((permission) => DISCORD_PERMISSION_LABELS_AR[permission]),
    };
  }

  /** هل يملك العضو الرتبة الوظيفية المطلوبة (حسب ربط لوحة التحكم)؟ */
  public async hasStaffRole(member: GuildMember, staffRole: StaffRoleKey): Promise<boolean> {
    const mappedRoleId = await this.getMappedRoleId(member.guild.id, staffRole);
    if (mappedRoleId === undefined) {
      // عند غياب الربط يُشترط امتلاك صلاحية «إدارة الخادم» كبديل افتراضي
      return member.permissions.has('ManageGuild');
    }
    return member.roles.cache.has(mappedRoleId);
  }

  /** إبطال الكاش بعد تعديل ربط الرتب من لوحة التحكم أو الأوامر. */
  public async invalidateGuild(guildId: string): Promise<void> {
    await this.cache.deleteByPrefix(buildCacheKey(PermissionManager.CACHE_NAMESPACE, guildId));
  }

  private async getMappedRoleId(
    guildId: string,
    staffRole: StaffRoleKey,
  ): Promise<string | undefined> {
    const key = buildCacheKey(PermissionManager.CACHE_NAMESPACE, guildId, staffRole);
    const cached = await this.cache.get<string | null>(key);
    if (cached !== undefined) {
      return cached ?? undefined;
    }
    const mappings = await this.settings.listStaffRoles(guildId);
    const match = mappings.find((mapping) => mapping.key === staffRole);
    await this.cache.set(key, match?.roleId ?? null, CACHE_TTL.MEDIUM);
    return match?.roleId;
  }
}
