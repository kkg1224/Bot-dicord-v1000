import sharp from 'sharp';
import { ExternalServiceError, truncate } from '@nexus/core';

/** أبعاد بطاقة الرتبة الثابتة. */
const CARD_WIDTH = 900;
const CARD_HEIGHT = 260;
const AVATAR_SIZE = 160;
const AVATAR_LEFT = 50;
const AVATAR_TOP = (CARD_HEIGHT - AVATAR_SIZE) / 2;
const BAR_WIDTH = 600;
const BAR_HEIGHT = 30;
const BAR_LEFT = 250;
const BAR_TOP = 175;
const MAX_FETCH_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 5_000;

export interface RankCardInput {
  readonly displayName: string;
  readonly avatarUrl: string;
  readonly level: number;
  readonly rank: number;
  readonly totalMembers: number;
  readonly currentLevelXp: number;
  readonly requiredLevelXp: number;
}

/** تهريب النصوص قبل إدراجها داخل SVG لمنع كسر البنية. */
function escapeXml(value: string): string {
  return value
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
    .replace(/'/gu, '&apos;');
}

/** جلب صورة العضو الرمزية بحدود زمنية وحجمية صارمة. */
async function fetchAvatarBuffer(url: string): Promise<Buffer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new ExternalServiceError('تعذّر جلب الصورة الرمزية', {
        userMessage: 'تعذّر تحميل الصورة الرمزية، أعد المحاولة لاحقاً.',
        context: { status: response.status },
      });
    }
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_FETCH_BYTES) {
      throw new ExternalServiceError('حجم الصورة الرمزية يتجاوز الحد المسموح', {
        userMessage: 'حجم الصورة الرمزية كبير جداً.',
        context: { bytes: arrayBuffer.byteLength },
      });
    }
    return Buffer.from(arrayBuffer);
  } finally {
    clearTimeout(timeout);
  }
}

/** قصّ الصورة الرمزية على شكل دائرة. */
async function buildCircularAvatar(avatarUrl: string): Promise<Buffer> {
  const raw = await fetchAvatarBuffer(avatarUrl);
  const resized = await sharp(raw)
    .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: 'cover' })
    .png()
    .toBuffer();
  const mask = Buffer.from(
    `<svg width="${AVATAR_SIZE}" height="${AVATAR_SIZE}" xmlns="http://www.w3.org/2000/svg">
       <circle cx="${AVATAR_SIZE / 2}" cy="${AVATAR_SIZE / 2}" r="${AVATAR_SIZE / 2}" fill="#fff" />
     </svg>`,
  );
  return sharp(resized)
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

/** بناء طبقة النصوص وشريط التقدّم (اتجاه من اليمين إلى اليسار). */
function buildOverlay(input: RankCardInput): Buffer {
  const name = escapeXml(truncate(input.displayName, 20));
  const progressRatio = Math.min(1, input.currentLevelXp / Math.max(1, input.requiredLevelXp));
  const filledWidth = Math.max(BAR_HEIGHT, Math.round(BAR_WIDTH * progressRatio));
  const svg = `
    <svg width="${CARD_WIDTH}" height="${CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#161829" />
          <stop offset="100%" stop-color="#3b3f8f" />
        </linearGradient>
      </defs>
      <style>
        .name { font-family: 'DejaVu Sans', sans-serif; font-size: 40px; font-weight: bold; fill: #ffffff; }
        .meta { font-family: 'DejaVu Sans', sans-serif; font-size: 26px; fill: #cdd0ff; }
        .xp { font-family: 'DejaVu Sans', sans-serif; font-size: 22px; fill: #ffffff; }
      </style>
      <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#bg)" rx="24" ry="24" />
      <text x="${CARD_WIDTH - 50}" y="90" class="name" text-anchor="end" direction="rtl">${name}</text>
      <text x="${CARD_WIDTH - 50}" y="135" class="meta" text-anchor="end" direction="rtl">المستوى ${input.level} • الترتيب ${input.rank} من ${input.totalMembers}</text>
      <rect x="${BAR_LEFT}" y="${BAR_TOP}" width="${BAR_WIDTH}" height="${BAR_HEIGHT}" rx="15" ry="15" fill="#0f1020" fill-opacity="0.75" />
      <rect x="${BAR_LEFT}" y="${BAR_TOP}" width="${filledWidth}" height="${BAR_HEIGHT}" rx="15" ry="15" fill="#57f287" />
      <text x="${BAR_LEFT + BAR_WIDTH / 2}" y="${BAR_TOP + BAR_HEIGHT - 8}" class="xp" text-anchor="middle">${input.currentLevelXp} / ${input.requiredLevelXp} XP</text>
    </svg>`;
  return Buffer.from(svg);
}

/**
 * توليد بطاقة الرتبة بصيغة PNG.
 * تُنفَّذ كل عمليات المعالجة في الذاكرة دون كتابة ملفات مؤقتة.
 */
export async function renderRankCard(input: RankCardInput): Promise<Buffer> {
  const avatar = await buildCircularAvatar(input.avatarUrl);
  return sharp(buildOverlay(input))
    .composite([{ input: avatar, top: Math.round(AVATAR_TOP), left: AVATAR_LEFT }])
    .png({ compressionLevel: 8 })
    .toBuffer();
}
