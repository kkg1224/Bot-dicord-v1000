import { requireManagedGuild } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { ActionForm } from '@/components/action-form';
import {
  CheckboxField,
  NumberField,
  SelectField,
  SettingsCard,
  TextAreaField,
  TextField,
} from '@/components/fields';
import { PageHeader } from '@/components/page-header';
import { saveVerificationSettings } from './actions';

/** طرق التحقّق المتاحة. */
const METHOD_OPTIONS: readonly (readonly [string, string])[] = [
  ['BUTTON', 'زر مباشر'],
  ['CAPTCHA', 'رمز تحقّق (كابتشا)'],
];

/** صفحة ضبط نظام التحقّق من الأعضاء. */
export default async function VerificationPage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  await requireManagedGuild(guildId);
  const { repositories } = getServices();
  const [settings, verifiedCount] = await Promise.all([
    repositories.verification.getSettings(guildId),
    repositories.verification.countVerified(guildId),
  ]);

  return (
    <>
      <PageHeader
        description="امنع الحسابات المزيفة عبر لوحة تحقّق بزر أو رمز كابتشا مع مهلة اختيارية."
        title="نظام التحقّق"
      />
      <div className="space-y-6">
        <SettingsCard title="الإعدادات">
          <ActionForm action={saveVerificationSettings}>
            <input name="guildId" type="hidden" value={guildId} />
            <CheckboxField
              defaultChecked={settings.enabled}
              label="تفعيل نظام التحقّق"
              name="enabled"
            />
            <SelectField
              defaultValue={settings.method}
              label="طريقة التحقّق"
              name="method"
              options={METHOD_OPTIONS}
            />
            <TextField
              defaultValue={settings.verifiedRoleId ?? ''}
              label="معرّف رتبة المتحقّقين"
              name="verifiedRoleId"
            />
            <TextField
              defaultValue={settings.unverifiedRoleId ?? ''}
              label="معرّف رتبة غير المتحقّقين (تُسحب بعد التحقّق)"
              name="unverifiedRoleId"
            />
            <TextField
              defaultValue={settings.channelId ?? ''}
              label="معرّف قناة التحقّق"
              name="channelId"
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
            <NumberField
              defaultValue={settings.timeoutMinutes}
              label="مهلة التحقّق بالدقائق (0 = بلا مهلة)"
              max={10080}
              min={0}
              name="timeoutMinutes"
            />
            <CheckboxField
              defaultChecked={settings.kickOnTimeout}
              label="طرد العضو عند انتهاء المهلة دون تحقّق"
              name="kickOnTimeout"
            />
          </ActionForm>
        </SettingsCard>

        <SettingsCard title="الإحصاءات">
          <p className="text-sm text-slate-300">عدد الأعضاء المتحقّقين: {verifiedCount}</p>
        </SettingsCard>
      </div>
    </>
  );
}
