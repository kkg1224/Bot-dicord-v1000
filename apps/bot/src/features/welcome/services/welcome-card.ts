import sharp from 'sharp';
import { assertSafeExternalUrl, ExternalServiceError, truncate } from '@nexus/core';

/** أبعاد بطاقة الترحيب الثابتة. */
const CARD_WIDTH = 1000;
const CARD_HEIGHT = 300;
const AVATAR_SIZE = 180;
const AVATAR_LEFT = 60;
const AVATAR_TOP = (CARD_HEIGHT - AVATAR_SIZE) / 2;
const MAX_FETCH_BYTES = 5 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 5_000;

export interface WelcomeCardInput {
  readonly displayName: string;
  readonly guildName: string;
  readonly memberPosition: number;
  readonly avatarUrl: string;
  /** خلفية مخصّصة اختيارية (يجب أن تكون https ومن شبكة عامة). */
  readonly backgroundUrl?: string | null;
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

/** جلب صورة خارجية بحدود زمنية وحجمية صارمة. */
async function fetchImageBuffer(url: string, validateUrl: boolean): Promise<Buffer> {
  if (validateUrl) {
    await assertSafeExternalUrl(url);
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new ExternalServiceError('تعذّر جلب الصورة المطلوبة', {
        userMessage: 'تعذّر تحميل الصورة، تأكّد من صحة الرابط.',
        context: { status: response.status },
      });
    }
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_FETCH_BYTES) {
      throw new ExternalServiceError('حجم الصورة يتجاوز الحد المسموح', {
        userMessage: 'حجم الصورة يتجاوز 5 ميغابايت.',
        context: { bytes: arrayBuffer.byteLength },
      });
    }
    return Buffer.from(arrayBuffer);
  } finally {
    clearTimeout(timeout);
  }
}

/** بناء الخلفية: صورة مخصّصة إن وُجدت، وإلّا تدرّج لوني افتراضي. */
async function buildBackground(backgroundUrl?: string | null): Promise<Buffer> {
  if (backgroundUrl !== undefined && backgroundUrl !== null && backgroundUrl.length > 0) {
    const raw = await fetchImageBuffer(backgroundUrl, true);
    return sharp(raw)
      .resize(CARD_WIDTH, CARD_HEIGHT, { fit: 'cover', position: 'center' })
      .png()
      .toBuffer();
  }
  const gradient = `
    <svg width="${CARD_WIDTH}" height="${CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1e1f36" />
          <stop offset="100%" stop-color="#5865f2" />
        </linearGradient>
      </defs>
      <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="url(#bg)" rx="24" ry="24" />
    </svg>`;
  return sharp(Buffer.from(gradient)).png().toBuffer();
}

/** قصّ الصورة الرمزية على شكل دائرة. */
async function buildCircularAvatar(avatarUrl: string): Promise<Buffer> {
  const raw = await fetchImageBuffer(avatarUrl, false);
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

/** بناء طبقة النصوص العربية (اتجاه من اليمين إلى اليسار). */
function buildTextLayer(input: WelcomeCardInput): Buffer {
  const name = escapeXml(truncate(input.displayName, 22));
  const guildName = escapeXml(truncate(input.guildName, 28));
  const svg = `
    <svg width="${CARD_WIDTH}" height="${CARD_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
      <style>
        .title { font-family: 'DejaVu Sans', sans-serif; font-size: 46px; font-weight: bold; fill: #ffffff; }
        .name { font-family: 'DejaVu Sans', sans-serif; font-size: 38px; fill: #ffffff; }
        .meta { font-family: 'DejaVu Sans', sans-serif; font-size: 26px; fill: #d5d7ff; }
      </style>
      <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="#000000" fill-opacity="0.35" rx="24" ry="24" />
      <text x="${CARD_WIDTH - 60}" y="110" class="title" text-anchor="end" direction="rtl">أهلاً بك في ${guildName}</text>
      <text x="${CARD_WIDTH - 60}" y="175" class="name" text-anchor="end" direction="rtl">${name}</text>
      <text x="${CARD_WIDTH - 60}" y="225" class="meta" text-anchor="end" direction="rtl">العضو رقم ${input.memberPosition}</text>
    </svg>`;
  return Buffer.from(svg);
}

/**
 * توليد بطاقة ترحيب بصيغة PNG.
 * تُنفَّذ كل عمليات المعالجة في الذاكرة دون كتابة ملفات مؤقتة.
 */
export async function renderWelcomeCard(input: WelcomeCardInput): Promise<Buffer> {
  const [background, avatar] = await Promise.all([
    buildBackground(input.backgroundUrl),
    buildCircularAvatar(input.avatarUrl),
  ]);

  return sharp(background)
    .composite([
      { input: buildTextLayer(input), top: 0, left: 0 },
      { input: avatar, top: Math.round(AVATAR_TOP), left: AVATAR_LEFT },
    ])
    .png({ compressionLevel: 8 })
    .toBuffer();
}
