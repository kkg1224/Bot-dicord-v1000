import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireManagedGuild } from '@/lib/authorization';

const NAVIGATION: readonly (readonly [string, string])[] = [
  ['', 'نظرة عامة'],
  ['/welcome', 'الترحيب والمغادرة'],
  ['/autorole', 'الرتب التلقائية'],
  ['/protection', 'الحماية'],
  ['/moderation', 'الإشراف'],
  ['/leveling', 'المستويات'],
  ['/tickets', 'التذاكر'],
  ['/verification', 'التحقّق'],
  ['/logs', 'السجلات'],
];

/** هيكل صفحات الخادم: تحقق من الصلاحية ثم قائمة تنقّل جانبية. */
export default async function GuildLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  const { guild } = await requireManagedGuild(guildId);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 lg:flex-row">
      <aside className="lg:w-60">
        <div className="card">
          <p className="mb-4 text-sm text-slate-400">الخادم الحالي</p>
          <p className="mb-4 font-semibold">{guild.name}</p>
          <nav className="flex flex-col gap-1 text-sm">
            {NAVIGATION.map(([path, label]) => (
              <Link
                className="rounded-lg px-3 py-2 text-slate-300 transition hover:bg-white/5 hover:text-white"
                href={`/dashboard/${guildId}${path}`}
                key={path}
              >
                {label}
              </Link>
            ))}
          </nav>
          <form action="/api/auth/logout" className="mt-4" method="post">
            <button className="text-xs text-slate-500 hover:text-red-300" type="submit">
              تسجيل الخروج
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1">{children}</main>
    </div>
  );
}
