import { NextResponse } from 'next/server';
import { buildAuthorizationUrl } from '@/lib/discord-oauth';
import { issueOAuthState } from '@/lib/session';

/** بدء تدفّق OAuth2 مع حماية CSRF عبر قيمة state موقّعة. */
export async function GET(): Promise<NextResponse> {
  const state = await issueOAuthState();
  return NextResponse.redirect(buildAuthorizationUrl(state));
}
