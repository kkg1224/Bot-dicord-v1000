import { z } from 'zod';
import { ExternalServiceError } from '@nexus/core';
import { getDashboardConfig } from './config';

const DISCORD_API_BASE = 'https://discord.com/api/v10';
/** صلاحية «إدارة الخادم» في بتّات صلاحيات ديسكورد. */
const MANAGE_GUILD_FLAG = 1n << 5n;
const OAUTH_SCOPES = ['identify', 'guilds'] as const;

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string().min(1),
  expires_in: z.number().int().positive(),
});

const userResponseSchema = z.object({
  id: z.string().regex(/^\d{17,20}$/u),
  username: z.string().min(1),
  global_name: z.string().nullable().optional(),
  avatar: z.string().nullable(),
});

const guildResponseSchema = z.array(
  z.object({
    id: z.string().regex(/^\d{17,20}$/u),
    name: z.string().min(1),
    icon: z.string().nullable(),
    owner: z.boolean(),
    permissions: z.string(),
  }),
);

export type DiscordUser = z.infer<typeof userResponseSchema>;
export type DiscordGuildSummary = z.infer<typeof guildResponseSchema>[number];

/** بناء رابط تفويض ديسكورد. */
export function buildAuthorizationUrl(state: string): string {
  const config = getDashboardConfig();
  const params = new URLSearchParams({
    client_id: config.DISCORD_CLIENT_ID,
    redirect_uri: `${config.DASHBOARD_URL}/api/auth/callback`,
    response_type: 'code',
    scope: OAUTH_SCOPES.join(' '),
    state,
    prompt: 'consent',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

/** استدعاء واجهة ديسكورد مع تحويل الأخطاء إلى خطأ موحّد. */
async function callDiscord(path: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(`${DISCORD_API_BASE}${path}`, init);
  if (!response.ok) {
    throw new ExternalServiceError('فشل الاتصال بواجهة ديسكورد', {
      userMessage: 'تعذّر الاتصال بديسكورد، حاول مرة أخرى بعد قليل.',
      context: { path, status: response.status },
    });
  }
  return response.json();
}

/** تبديل رمز التفويض برمز وصول. */
export async function exchangeCodeForToken(code: string): Promise<string> {
  const config = getDashboardConfig();
  const body = new URLSearchParams({
    client_id: config.DISCORD_CLIENT_ID,
    client_secret: config.DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: `${config.DASHBOARD_URL}/api/auth/callback`,
  });
  const payload = await callDiscord('/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    cache: 'no-store',
  });
  return tokenResponseSchema.parse(payload).access_token;
}

/** جلب بيانات المستخدم الحالي. */
export async function fetchCurrentUser(accessToken: string): Promise<DiscordUser> {
  const payload = await callDiscord('/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  return userResponseSchema.parse(payload);
}

/** جلب خوادم المستخدم التي يملك فيها صلاحية الإدارة. */
export async function fetchManagedGuilds(accessToken: string): Promise<DiscordGuildSummary[]> {
  const payload = await callDiscord('/users/@me/guilds', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  return guildResponseSchema
    .parse(payload)
    .filter((guild) => guild.owner || (BigInt(guild.permissions) & MANAGE_GUILD_FLAG) !== 0n);
}
