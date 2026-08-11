import { NextResponse, type NextRequest } from 'next/server';
import { toError } from '@nexus/core';
import { exchangeCodeForToken, fetchCurrentUser, fetchManagedGuilds } from '@/lib/discord-oauth';
import { consumeOAuthState, createSession } from '@/lib/session';
import { getDashboardConfig } from '@/lib/config';
import { getServices } from '@/lib/services';

/** استقبال رد ديسكورد وإنشاء جلسة موقّعة تحتوي على الخوادم المُدارة فقط. */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const config = getDashboardConfig();
  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');

  if (code === null || state === null || !(await consumeOAuthState(state))) {
    return NextResponse.redirect(`${config.DASHBOARD_URL}/?error=invalid_state`);
  }

  try {
    const accessToken = await exchangeCodeForToken(code);
    const [user, guilds] = await Promise.all([
      fetchCurrentUser(accessToken),
      fetchManagedGuilds(accessToken),
    ]);
    await createSession({
      userId: user.id,
      username: user.global_name ?? user.username,
      avatarHash: user.avatar,
      managedGuildIds: guilds.map((guild) => guild.id),
      issuedAt: Date.now(),
    });
    return NextResponse.redirect(`${config.DASHBOARD_URL}/dashboard`);
  } catch (error) {
    getServices().logger.error({ message: toError(error).message }, 'فشل تسجيل الدخول عبر ديسكورد');
    return NextResponse.redirect(`${config.DASHBOARD_URL}/?error=oauth_failed`);
  }
}
