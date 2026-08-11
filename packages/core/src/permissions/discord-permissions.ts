/**
 * أعلام صلاحيات ديسكورد المستخدمة في المنصّة.
 * نُعرّفها هنا كأرقام bigint حتى تبقى الحزمة مستقلّة عن مكتبة discord.js
 * فتُستخدم في البوت ولوحة التحكم معاً.
 */
export const DISCORD_PERMISSION_FLAGS = {
  CreateInstantInvite: 1n << 0n,
  KickMembers: 1n << 1n,
  BanMembers: 1n << 2n,
  Administrator: 1n << 3n,
  ManageChannels: 1n << 4n,
  ManageGuild: 1n << 5n,
  ViewAuditLog: 1n << 7n,
  SendMessages: 1n << 11n,
  ManageMessages: 1n << 13n,
  EmbedLinks: 1n << 14n,
  AttachFiles: 1n << 15n,
  ReadMessageHistory: 1n << 16n,
  ManageRoles: 1n << 28n,
  ManageWebhooks: 1n << 29n,
  ModerateMembers: 1n << 40n,
} as const;

export type DiscordPermissionName = keyof typeof DISCORD_PERMISSION_FLAGS;

/** أسماء الصلاحيات بالعربية لعرضها في الرسائل. */
export const DISCORD_PERMISSION_LABELS_AR: Readonly<Record<DiscordPermissionName, string>> = {
  CreateInstantInvite: 'إنشاء دعوة',
  KickMembers: 'طرد الأعضاء',
  BanMembers: 'حظر الأعضاء',
  Administrator: 'مدير',
  ManageChannels: 'إدارة القنوات',
  ManageGuild: 'إدارة الخادم',
  ViewAuditLog: 'عرض سجل التدقيق',
  SendMessages: 'إرسال الرسائل',
  ManageMessages: 'إدارة الرسائل',
  EmbedLinks: 'تضمين الروابط',
  AttachFiles: 'إرفاق الملفات',
  ReadMessageHistory: 'قراءة سجل الرسائل',
  ManageRoles: 'إدارة الرتب',
  ManageWebhooks: 'إدارة الويب هوك',
  ModerateMembers: 'إشراف الأعضاء',
};

/** تحويل نص الصلاحيات القادم من واجهة ديسكورد إلى bigint بأمان. */
export function parsePermissionBits(rawPermissions: string): bigint {
  try {
    return BigInt(rawPermissions);
  } catch {
    return 0n;
  }
}

/** هل تحتوي مجموعة الصلاحيات على الصلاحية المطلوبة (مع اعتبار Administrator)؟ */
export function hasPermission(permissionBits: bigint, permission: DiscordPermissionName): boolean {
  if ((permissionBits & DISCORD_PERMISSION_FLAGS.Administrator) !== 0n) {
    return true;
  }
  return (permissionBits & DISCORD_PERMISSION_FLAGS[permission]) !== 0n;
}

/** التحقق من امتلاك كل الصلاحيات المطلوبة. */
export function hasAllPermissions(
  permissionBits: bigint,
  permissions: readonly DiscordPermissionName[],
): boolean {
  return permissions.every((permission) => hasPermission(permissionBits, permission));
}

/** إرجاع الصلاحيات الناقصة فقط لعرضها للمستخدم. */
export function findMissingPermissions(
  permissionBits: bigint,
  permissions: readonly DiscordPermissionName[],
): DiscordPermissionName[] {
  return permissions.filter((permission) => !hasPermission(permissionBits, permission));
}
