import { requireManagedGuild } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { PageHeader } from '@/components/page-header';

/** نظرة عامة على حالة الخادم وأهم الإحصائيات. */
export default async function GuildOverviewPage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  const { guild } = await requireManagedGuild(guildId);
  const { repositories } = getServices();

  const [welcome, antiRaid, autoRoles, statistics, levels, rankedCount, tickets, verification] =
    await Promise.all([
      repositories.welcome.getWelcomeSettings(guildId),
      repositories.antiRaid.getSettings(guildId),
      repositories.autoRoles.list(guildId),
      repositories.moderation.getStatistics(guildId),
      repositories.levels.getSettings(guildId),
      repositories.levels.countRanked(guildId),
      repositories.tickets.getStatistics(guildId),
      repositories.verification.countVerified(guildId),
    ]);

  const cards: readonly (readonly [string, string])[] = [
    ['رسائل الترحيب', welcome.enabled ? 'مفعّلة' : 'معطّلة'],
    ['الحماية من الغارات', antiRaid.enabled ? 'مفعّلة' : 'معطّلة'],
    ['الرتب التلقائية', `${autoRoles.length} رتبة`],
    ['حالات الإشراف', `${statistics.total} حالة`],
    ['التحذيرات', `${statistics.warnings}`],
    ['الحظر', `${statistics.bans}`],
    ['نظام المستويات', levels.enabled ? `مفعّل — ${rankedCount} عضو` : 'معطّل'],
    ['التذاكر المفتوحة', `${tickets.open + tickets.claimed}`],
    ['الأعضاء المتحقّقون', `${verification}`],
  ];

  return (
    <>
      <PageHeader description={`لغة الخادم الحالية: ${guild.locale}`} title="نظرة عامة" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <div className="card" key={label}>
            <p className="text-sm text-slate-400">{label}</p>
            <p className="mt-2 text-xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
    </>
  );
}
