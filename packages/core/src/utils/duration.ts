import { ValidationError } from '../errors/index.js';

/** معاملات تحويل وحدات المدة إلى مللي ثانية. */
const UNIT_TO_MS: Readonly<Record<string, number>> = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

const DURATION_PATTERN = /^(\d+)\s*(s|m|h|d|w)$/iu;

/**
 * تحويل نص المدة (مثل `10m` أو `2h`) إلى مللي ثانية.
 * يرمي ValidationError عند صيغة غير صالحة.
 */
export function parseDuration(input: string): number {
  const match = DURATION_PATTERN.exec(input.trim());
  if (match === null) {
    throw new ValidationError('صيغة المدة غير صالحة، استخدم مثل: 30s أو 10m أو 2h أو 7d', {
      userMessage: 'صيغة المدة غير صالحة. أمثلة صحيحة: 30s، 10m، 2h، 7d.',
      context: { input },
    });
  }
  const amountText = match[1] ?? '0';
  const unit = (match[2] ?? 's').toLowerCase();
  const multiplier = UNIT_TO_MS[unit] ?? UNIT_TO_MS['s'] ?? 1_000;
  const amount = Number.parseInt(amountText, 10);
  if (amount <= 0) {
    throw new ValidationError('يجب أن تكون المدة أكبر من صفر', {
      userMessage: 'يجب أن تكون المدة أكبر من صفر.',
      context: { input },
    });
  }
  return amount * multiplier;
}

/** صياغة مدة بالمللي ثانية إلى نص عربي مقروء. */
export function formatDurationArabic(durationMs: number): string {
  if (durationMs < 1_000) {
    return 'أقل من ثانية';
  }
  const units: readonly (readonly [number, string, string, string])[] = [
    [86_400_000, 'يوم', 'يومان', 'أيام'],
    [3_600_000, 'ساعة', 'ساعتان', 'ساعات'],
    [60_000, 'دقيقة', 'دقيقتان', 'دقائق'],
    [1_000, 'ثانية', 'ثانيتان', 'ثوانٍ'],
  ];
  const parts: string[] = [];
  let remaining = Math.floor(durationMs);
  for (const [unitMs, singular, dual, plural] of units) {
    const value = Math.floor(remaining / unitMs);
    if (value <= 0) {
      continue;
    }
    remaining -= value * unitMs;
    if (value === 1) {
      parts.push(singular);
    } else if (value === 2) {
      parts.push(dual);
    } else if (value <= 10) {
      parts.push(`${value} ${plural}`);
    } else {
      parts.push(`${value} ${singular}`);
    }
    if (parts.length === 2) {
      break;
    }
  }
  return parts.join(' و');
}
