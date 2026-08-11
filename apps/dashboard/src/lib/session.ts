import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { getDashboardConfig } from './config';

export const SESSION_COOKIE_NAME = 'nexus_session';
export const OAUTH_STATE_COOKIE_NAME = 'nexus_oauth_state';
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/** بنية الجلسة المحفوظة داخل الكوكي الموقّعة. */
const sessionPayloadSchema = z.object({
  userId: z.string().regex(/^\d{17,20}$/u),
  username: z.string().min(1).max(64),
  avatarHash: z.string().max(64).nullable(),
  /** معرّفات الخوادم التي يملك فيها المستخدم صلاحية الإدارة. */
  managedGuildIds: z.array(z.string().regex(/^\d{17,20}$/u)).max(200),
  issuedAt: z.number().int().positive(),
});

export type SessionPayload = z.infer<typeof sessionPayloadSchema>;

/** توقيع النص باستخدام سر الجلسة (HMAC-SHA256). */
function sign(value: string): string {
  return createHmac('sha256', getDashboardConfig().SESSION_SECRET)
    .update(value)
    .digest('base64url');
}

/** مقارنة توقيعين بزمن ثابت لمنع هجمات التوقيت. */
function isSignatureValid(value: string, signature: string): boolean {
  const expected = Buffer.from(sign(value));
  const provided = Buffer.from(signature);
  return expected.length === provided.length && timingSafeEqual(expected, provided);
}

/** تحويل الجلسة إلى نص موقّع. */
function serializeSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

/** قراءة الجلسة من النص الموقّع مع التحقق من صحته وصلاحيته. */
function deserializeSession(raw: string): SessionPayload | null {
  const [body, signature] = raw.split('.');
  if (body === undefined || signature === undefined || !isSignatureValid(body, signature)) {
    return null;
  }
  const parsed = sessionPayloadSchema.safeParse(
    JSON.parse(Buffer.from(body, 'base64url').toString('utf8')),
  );
  if (!parsed.success) {
    return null;
  }
  if (Date.now() - parsed.data.issuedAt > SESSION_MAX_AGE_SECONDS * 1000) {
    return null;
  }
  return parsed.data;
}

/** حفظ الجلسة في كوكي آمنة (HttpOnly + SameSite=Lax). */
export async function createSession(payload: SessionPayload): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, serializeSession(payload), {
    httpOnly: true,
    sameSite: 'lax',
    secure: getDashboardConfig().NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** قراءة الجلسة الحالية إن وُجدت. */
export async function readSession(): Promise<SessionPayload | null> {
  const raw = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  if (raw === undefined) {
    return null;
  }
  try {
    return deserializeSession(raw);
  } catch {
    return null;
  }
}

/** حذف الجلسة عند تسجيل الخروج. */
export async function destroySession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE_NAME);
}

/** توليد قيمة state لحماية تدفّق OAuth من تزوير الطلبات. */
export async function issueOAuthState(): Promise<string> {
  const state = randomBytes(24).toString('base64url');
  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE_NAME, `${state}.${sign(state)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getDashboardConfig().NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  return state;
}

/** التحقق من قيمة state القادمة من ديسكورد ثم إبطالها. */
export async function consumeOAuthState(state: string): Promise<boolean> {
  const store = await cookies();
  const raw = store.get(OAUTH_STATE_COOKIE_NAME)?.value;
  store.delete(OAUTH_STATE_COOKIE_NAME);
  if (raw === undefined) {
    return false;
  }
  const [value, signature] = raw.split('.');
  if (value === undefined || signature === undefined) {
    return false;
  }
  return value === state && isSignatureValid(value, signature);
}
