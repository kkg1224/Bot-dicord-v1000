import { requireManagedGuild } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { ActionForm } from '@/components/action-form';
import {
  CheckboxField,
  NumberField,
  SettingsCard,
  TextAreaField,
  TextField,
} from '@/components/fields';
import { PageHeader } from '@/components/page-header';
import { saveTicketSettings } from './actions';

/** ترجمة حالة التذكرة إلى نص عربي. */
const STATUS_LABELS: Readonly<Record<string, string>> = {
  OPEN: 'مفتوحة',
  CLAIMED: 'مُستلمة',
  CLOSED: 'مغلقة',
};

/** صفحة ضبط نظام التذاكر مع إحصاءاتها وآخر التذاكر. */
export default async function TicketsPage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  await requireManagedGuild(guildId);
  const { repositories } = getServices();
  const [settings, statistics, recent] = await Promise.all([
    repositories.tickets.getSettings(guildId),
    repositories.tickets.getStatistics(guildId),
    repositories.tickets.listRecent(guildId, 10),
  ]);

  return (
    <>
      <PageHeader
        description="لوحة دعم بأزرار تفتح قناة خاصة لكل عضو مع استلام وإغلاق ونسخة نصية."
        title="نظام التذاكر"
      />
      <div className="space-y-6">
        <SettingsCard title="الإعدادات">
          <ActionForm action={saveTicketSettings}>
            <input name="guildId" type="hidden" value={guildId} />
            <CheckboxField
              defaultChecked={settings.enabled}
              label="تفعيل نظام التذاكر"
              name="enabled"
            />
            <TextField
              defaultValue={settings.categoryId ?? ''}
              label="معرّف تصنيف قنوات التذاكر"
              name="categoryId"
            />
            <TextField
              defaultValue={settings.supportRoleId ?? ''}
              label="معرّف رتبة فريق الدعم"
              name="supportRoleId"
            />
            <TextField
              defaultValue={settings.transcriptChannelId ?? ''}
              label="معرّف قناة النسخ النصية"
              name="transcriptChannelId"
            />
            <NumberField
              defaultValue={settings.maxOpenPerUser}
              label="أقصى تذاكر مفتوحة للعضو"
              max={10}
              min={1}
              name="maxOpenPerUser"
            />
            <TextField
              defaultValue={settings.panelTitle}
              label="عنوان اللوحة"
              maxLength={100}
              name="panelTitle"
            />
            <TextAreaField
              defaultValue={settings.panelDescription}
              label="وصف اللوحة"
              maxLength={1000}
              name="panelDescription"
            />
            <TextField
              defaultValue={settings.panelButtonLabel}
              label="نص زر فتح التذكرة"
              maxLength={80}
              name="panelButtonLabel"
            />
            <TextAreaField
              defaultValue={settings.welcomeMessage}
              hint="المتغير المتاح: {user}"
              label="رسالة الترحيب داخل التذكرة"
              maxLength={1000}
              name="welcomeMessage"
            />
          </ActionForm>
        </SettingsCard>

        <SettingsCard title="الإحصاءات">
          <ul className="grid grid-cols-3 gap-3 text-sm">
            <li className="rounded-lg bg-surface px-3 py-2">مفتوحة: {statistics.open}</li>
            <li className="rounded-lg bg-surface px-3 py-2">مُستلمة: {statistics.claimed}</li>
            <li className="rounded-lg bg-surface px-3 py-2">مغلقة: {statistics.closed}</li>
          </ul>
        </SettingsCard>

        <SettingsCard title="آخر التذاكر">
          {recent.length === 0 ? (
            <p className="text-sm text-slate-400">لا توجد تذاكر بعد.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {recent.map((ticket) => (
                <li className="rounded-lg bg-surface px-3 py-2" key={ticket.id}>
                  <span className="font-semibold">#{ticket.number}</span>
                  <span className="mx-2 text-slate-500">•</span>
                  {STATUS_LABELS[ticket.status] ?? ticket.status}
                  <span className="mx-2 text-slate-500">•</span>
                  {ticket.ownerTag ?? ticket.ownerId}
                  <span className="mx-2 text-slate-500">•</span>
                  {ticket.createdAt.toLocaleString('ar')}
                </li>
              ))}
            </ul>
          )}
        </SettingsCard>
      </div>
    </>
  );
}
