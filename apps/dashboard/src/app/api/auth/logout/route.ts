import { NextResponse } from 'next/server';
import { destroySession } from '@/lib/session';
import { getDashboardConfig } from '@/lib/config';

/** إنهاء الجلسة وحذف الكوكي. */
export async function POST(): Promise<NextResponse> {
  await destroySession();
  return NextResponse.redirect(`${getDashboardConfig().DASHBOARD_URL}/`, { status: 303 });
}
