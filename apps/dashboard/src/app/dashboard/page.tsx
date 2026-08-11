import Link from 'next/link';
import { requireSession } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { PageHeader } from '@/components/page-header';

/** قائمة الخوادم التي يديرها المستخدم ويوجد فيها البوت. */
export default async function GuildSelectionPage() {
  const session = await requireSession();
  const guilds = await getServices().repositories.guilds.listActiveByIds(session.managedGuildIds);

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <PageHeader
        description={`أهلاً ${session.username}، اختر الخادم الذي تريد إدارته.`}
        title="خوادمك"
      />
      {guilds.length === 0 ? (
        <p className="card text-sm text-slate-300">
          لا يوجد خادم مشترك بينك وبين البوت. أضف البوت إلى خادمك ثم أعد تحميل الصفحة.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {guilds.map((guild) => (
            <li key={guild.id}>
              <Link
                className="card block transition hover:border-brand"
                href={`/dashboard/${guild.id}`}
              >
                <span className="text-lg font-semibold">{guild.name}</span>
                <span className="mt-1 block text-xs text-slate-500">{guild.id}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
