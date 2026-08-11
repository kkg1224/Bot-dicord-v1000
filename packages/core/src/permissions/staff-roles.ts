/**
 * الرتب الوظيفية الخاصة بالبوت: تُربط من لوحة التحكم برتب حقيقية في الخادم،
 * وعند غياب الربط يُشترط امتلاك صلاحية «إدارة الخادم» كبديل افتراضي.
 */
export const STAFF_ROLE_KEYS = [
  'MODERATOR',
  'PROTECTION_MANAGER',
  'CONFIG_MANAGER',
  'SUPPORT_AGENT',
] as const;

export type StaffRoleKey = (typeof STAFF_ROLE_KEYS)[number];

export const STAFF_ROLE_LABELS_AR: Readonly<Record<StaffRoleKey, string>> = {
  MODERATOR: 'مشرف',
  PROTECTION_MANAGER: 'مسؤول الحماية',
  CONFIG_MANAGER: 'مسؤول الإعدادات',
  SUPPORT_AGENT: 'موظّف الدعم',
};

/** التحقق من صحة مفتاح رتبة وظيفية قادم من مصدر خارجي. */
export function isStaffRoleKey(value: string): value is StaffRoleKey {
  return (STAFF_ROLE_KEYS as readonly string[]).includes(value);
}
