import { requireManagedGuild } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { ActionForm } from '@/components/action-form';
import { NumberField, SelectField, SettingsCard, TextField } from '@/components/fields';
import { PageHeader } from '@/components/page-header';
import { addAutoRole, removeAutoRole } from './actions';

const TARGET_OPTIONS: readonly (readonly [string, string])[] = [
  ['ALL', 'الجميع'],
  ['HUMANS', 'الأعضاء فقط'],
  ['BOTS', 'البوتات فقط'],
];

const TARGET_LABELS: Readonly<Record<string, string>> = {
  ALL: 'الجميع',
  HUMANS: 'الأعضاء فقط',
  BOTS: 'البوتات فقط',
};

/** صفحة إدارة الرتب التلقائية. */
export default async function AutoRolePage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  await requireManagedGuild(guildId);
  const entries = await getServices().repositories.autoRoles.list(guildId);

  return (
    <>
      <PageHeader
        description="تُمنح هذه الرتب تلقائياً للأعضاء عند انضمامهم، مع إمكانية التأخير."
        title="الرتب التلقائية"
      />
      <div className="space-y-6">
        <SettingsCard title="إضافة رتبة">
          <ActionForm action={addAutoRole} submitLabel="إضافة">
            <input name="guildId" type="hidden" value={guildId} />
            <TextField
              hint="انسخ معرّف الرتبة من ديسكورد بعد تفعيل وضع المطوّر."
              label="معرّف الرتبة"
              name="roleId"
            />
            <SelectField
              defaultValue="HUMANS"
              label="الفئة المستهدفة"
              name="target"
              options={TARGET_OPTIONS}
            />
            <NumberField
              defaultValue={0}
              label="التأخير بالثواني"
              max={3600}
              min={0}
              name="delaySeconds"
            />
          </ActionForm>
        </SettingsCard>

        <SettingsCard title="الرتب الحالية">
          {entries.length === 0 ? (
            <p className="text-sm text-slate-400">لا توجد رتب تلقائية بعد.</p>
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2"
                  key={entry.id}
                >
                  <span className="text-sm">
                    <span className="font-mono">{entry.roleId}</span>
                    <span className="mx-2 text-slate-500">•</span>
                    {TARGET_LABELS[entry.target] ?? entry.target}
                    <span className="mx-2 text-slate-500">•</span>
                    تأخير {entry.delaySeconds} ثانية
                  </span>
                  <ActionForm action={removeAutoRole} submitLabel="إزالة">
                    <input name="guildId" type="hidden" value={guildId} />
                    <input name="roleId" type="hidden" value={entry.roleId} />
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </SettingsCard>
      </div>
    </>
  );
}
