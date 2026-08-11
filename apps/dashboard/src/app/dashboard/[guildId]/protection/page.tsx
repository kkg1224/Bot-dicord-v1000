import { requireManagedGuild } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { ActionForm } from '@/components/action-form';
import {
  CheckboxField,
  NumberField,
  SelectField,
  SettingsCard,
  TextField,
} from '@/components/fields';
import { PageHeader } from '@/components/page-header';
import { saveAntiRaidSettings } from './actions';

const ACTION_LABELS: Readonly<Record<string, string>> = {
  ALERT_ONLY: 'تنبيه فقط',
  TIMEOUT: 'إسكات',
  KICK: 'طرد',
  BAN: 'حظر',
};

const ACTION_OPTIONS: readonly (readonly [string, string])[] = [
  ['ALERT_ONLY', 'تنبيه فقط'],
  ['TIMEOUT', 'إسكات'],
  ['KICK', 'طرد'],
  ['BAN', 'حظر'],
];

/** صفحة نظام الحماية من الغارات مع آخر الحوادث المسجّلة. */
export default async function ProtectionPage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  await requireManagedGuild(guildId);
  const { repositories } = getServices();
  const [settings, incidents] = await Promise.all([
    repositories.antiRaid.getSettings(guildId),
    repositories.antiRaid.listRecentIncidents(guildId, 10),
  ]);

  return (
    <>
      <PageHeader
        description="رصد موجات الانضمام المفاجئة واتخاذ إجراء تلقائي لحماية الخادم."
        title="الحماية من الغارات"
      />
      <div className="space-y-6">
        <SettingsCard title="الإعدادات">
          <ActionForm action={saveAntiRaidSettings}>
            <input name="guildId" type="hidden" value={guildId} />
            <CheckboxField defaultChecked={settings.enabled} label="تفعيل الحماية" name="enabled" />
            <NumberField
              defaultValue={settings.joinThreshold}
              label="عدد الانضمامات المشبوهة"
              max={50}
              min={3}
              name="joinThreshold"
            />
            <NumberField
              defaultValue={settings.intervalSeconds}
              label="النافذة الزمنية بالثواني"
              max={300}
              min={5}
              name="intervalSeconds"
            />
            <SelectField
              defaultValue={settings.action}
              label="الإجراء عند رصد غارة"
              name="action"
              options={ACTION_OPTIONS}
            />
            <NumberField
              defaultValue={settings.punishmentDurationMinutes}
              label="مدة العقوبة بالدقائق"
              max={40320}
              min={1}
              name="punishmentDurationMinutes"
            />
            <NumberField
              defaultValue={settings.minimumAccountAgeDays}
              label="أقل عمر مسموح للحساب بالأيام"
              max={365}
              min={0}
              name="minimumAccountAgeDays"
            />
            <TextField
              defaultValue={settings.alertChannelId ?? ''}
              label="معرّف قناة التنبيهات"
              name="alertChannelId"
            />
            <CheckboxField
              defaultChecked={settings.lockdownEnabled}
              label="إغلاق الخادم تلقائياً عند رصد غارة"
              name="lockdownEnabled"
            />
          </ActionForm>
        </SettingsCard>

        <SettingsCard title="آخر الحوادث">
          {incidents.length === 0 ? (
            <p className="text-sm text-slate-400">لا توجد حوادث مسجّلة.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {incidents.map((incident) => (
                <li className="rounded-lg bg-surface px-3 py-2" key={incident.id}>
                  <span className="font-semibold">
                    {ACTION_LABELS[incident.actionTaken] ?? incident.actionTaken}
                  </span>
                  <span className="mx-2 text-slate-500">•</span>
                  {incident.memberCount} عضو متأثر
                  <span className="mx-2 text-slate-500">•</span>
                  {incident.detectedAt.toLocaleString('ar')}
                </li>
              ))}
            </ul>
          )}
        </SettingsCard>
      </div>
    </>
  );
}
