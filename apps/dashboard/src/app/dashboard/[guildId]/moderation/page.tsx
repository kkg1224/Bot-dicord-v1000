import { requireManagedGuild } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { SettingsCard } from '@/components/fields';
import { PageHeader } from '@/components/page-header';

const ACTION_LABELS: Readonly<Record<string, string>> = {
  WARN: 'تحذير',
  KICK: 'طرد',
  BAN: 'حظر',
  TEMP_BAN: 'حظر مؤقّت',
  UNBAN: 'رفع حظر',
  TIMEOUT: 'إسكات',
  TIMEOUT_REMOVE: 'رفع إسكات',
  CLEAR: 'حذف رسائل',
};

/** صفحة عرض حالات الإشراف الأخيرة وإحصائياتها. */
export default async function ModerationPage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  await requireManagedGuild(guildId);
  const { moderation } = getServices().repositories;
  const [cases, statistics] = await Promise.all([
    moderation.listRecent(guildId, 25),
    moderation.getStatistics(guildId),
  ]);

  const summary: readonly (readonly [string, number])[] = [
    ['الإجمالي', statistics.total],
    ['تحذيرات', statistics.warnings],
    ['طرد', statistics.kicks],
    ['حظر', statistics.bans],
    ['إسكات', statistics.timeouts],
  ];

  return (
    <>
      <PageHeader description="سجل الإجراءات الإشرافية المنفّذة في الخادم." title="الإشراف" />
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {summary.map(([label, value]) => (
            <div className="card py-4" key={label}>
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-1 text-lg font-semibold">{value}</p>
            </div>
          ))}
        </div>

        <SettingsCard title="آخر الحالات">
          {cases.length === 0 ? (
            <p className="text-sm text-slate-400">لا توجد حالات مسجّلة.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="text-slate-400">
                  <tr>
                    <th className="px-2 py-2 font-medium">#</th>
                    <th className="px-2 py-2 font-medium">الإجراء</th>
                    <th className="px-2 py-2 font-medium">العضو</th>
                    <th className="px-2 py-2 font-medium">المشرف</th>
                    <th className="px-2 py-2 font-medium">السبب</th>
                    <th className="px-2 py-2 font-medium">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((moderationCase) => (
                    <tr className="border-t border-white/5" key={moderationCase.id}>
                      <td className="px-2 py-2">{moderationCase.caseNumber}</td>
                      <td className="px-2 py-2">
                        {ACTION_LABELS[moderationCase.type] ?? moderationCase.type}
                      </td>
                      <td className="px-2 py-2">
                        {moderationCase.targetTag ?? moderationCase.targetUserId}
                      </td>
                      <td className="px-2 py-2">
                        {moderationCase.moderatorTag ?? moderationCase.moderatorId}
                      </td>
                      <td className="px-2 py-2 text-slate-300">{moderationCase.reason}</td>
                      <td className="px-2 py-2 text-slate-400">
                        {moderationCase.createdAt.toLocaleString('ar')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SettingsCard>
      </div>
    </>
  );
}
