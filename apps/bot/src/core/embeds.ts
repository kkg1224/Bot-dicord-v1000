import { EmbedBuilder } from 'discord.js';

/** ألوان موحّدة للردود عبر المنصّة. */
export const EMBED_COLORS = {
  SUCCESS: 0x57f287,
  ERROR: 0xed4245,
  WARNING: 0xfee75c,
  INFO: 0x5865f2,
  NEUTRAL: 0x2b2d31,
} as const;

/**
 * رموز نصية تُرافق اللون دائماً،
 * لأن اللون وحده لا يكفي لنقل المعنى (متطلب إتاحة الوصول).
 */
const STATUS_PREFIX = {
  SUCCESS: '✅ تم',
  ERROR: '❌ خطأ',
  WARNING: '⚠️ تنبيه',
  INFO: 'ℹ️ معلومة',
} as const;

export type EmbedStatus = keyof typeof STATUS_PREFIX;

/** بناء رسالة مضمّنة موحّدة الشكل مع تسمية نصية للحالة. */
export function buildStatusEmbed(
  status: EmbedStatus,
  description: string,
  title?: string,
): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(EMBED_COLORS[status])
    .setTitle(title ?? STATUS_PREFIX[status])
    .setDescription(description)
    .setTimestamp(new Date());
}

/** رسالة مضمّنة محايدة للمحتوى التفصيلي. */
export function buildInfoEmbed(title: string, description?: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(EMBED_COLORS.INFO)
    .setTitle(title)
    .setTimestamp(new Date());
  if (description !== undefined) {
    embed.setDescription(description);
  }
  return embed;
}

/** تحويل لون نصي (#RRGGBB) إلى رقم مع قيمة احتياطية آمنة. */
export function parseHexColor(value: string, fallback: number = EMBED_COLORS.INFO): number {
  const match = /^#?([0-9a-f]{6})$/iu.exec(value.trim());
  if (match === null) {
    return fallback;
  }
  return Number.parseInt(match[1] ?? '', 16);
}
