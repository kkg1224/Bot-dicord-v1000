import { requireManagedGuild } from '@/lib/authorization';
import { getServices } from '@/lib/services';
import { ActionForm } from '@/components/action-form';
import { CheckboxField, SettingsCard, TextAreaField, TextField } from '@/components/fields';
import { PageHeader } from '@/components/page-header';
import { saveLeaveSettings, saveWelcomeSettings } from './actions';

const PLACEHOLDER_HINT = 'المتغيرات المتاحة: {user} و {server} و {memberCount}';

/** صفحة إعدادات الترحيب والمغادرة. */
export default async function WelcomePage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  await requireManagedGuild(guildId);
  const { repositories } = getServices();
  const [welcome, leave] = await Promise.all([
    repositories.welcome.getWelcomeSettings(guildId),
    repositories.welcome.getLeaveSettings(guildId),
  ]);

  return (
    <>
      <PageHeader
        description="تحكّم في رسالة استقبال الأعضاء الجدد ورسالة وداع المغادرين."
        title="الترحيب والمغادرة"
      />
      <div className="space-y-6">
        <SettingsCard title="رسالة الترحيب">
          <ActionForm action={saveWelcomeSettings}>
            <input name="guildId" type="hidden" value={guildId} />
            <CheckboxField defaultChecked={welcome.enabled} label="تفعيل الترحيب" name="enabled" />
            <TextField
              defaultValue={welcome.channelId ?? ''}
              hint="اتركه فارغاً لتعطيل الإرسال في قناة."
              label="معرّف قناة الترحيب"
              name="channelId"
            />
            <TextAreaField
              defaultValue={welcome.messageContent}
              hint={PLACEHOLDER_HINT}
              label="نص الرسالة"
              maxLength={1800}
              name="messageContent"
            />
            <CheckboxField
              defaultChecked={welcome.useEmbed}
              label="استخدام رسالة مضمّنة (Embed)"
              name="useEmbed"
            />
            <TextField
              defaultValue={welcome.embedTitle}
              label="عنوان الرسالة المضمّنة"
              maxLength={256}
              name="embedTitle"
            />
            <TextAreaField
              defaultValue={welcome.embedDescription}
              hint={PLACEHOLDER_HINT}
              label="وصف الرسالة المضمّنة"
              maxLength={1800}
              name="embedDescription"
            />
            <TextField
              defaultValue={welcome.embedColor}
              label="لون الرسالة (#RRGGBB)"
              maxLength={7}
              name="embedColor"
            />
            <CheckboxField
              defaultChecked={welcome.cardEnabled}
              label="إرفاق بطاقة ترحيب مصوّرة"
              name="cardEnabled"
            />
            <TextField
              defaultValue={welcome.cardBackgroundUrl ?? ''}
              hint="رابط صورة خلفية بصيغة https فقط."
              label="رابط خلفية البطاقة"
              maxLength={500}
              name="cardBackgroundUrl"
            />
            <CheckboxField
              defaultChecked={welcome.dmEnabled}
              label="إرسال رسالة خاصة للعضو"
              name="dmEnabled"
            />
            <TextAreaField
              defaultValue={welcome.dmMessage}
              hint={PLACEHOLDER_HINT}
              label="نص الرسالة الخاصة"
              maxLength={1800}
              name="dmMessage"
            />
          </ActionForm>
        </SettingsCard>

        <SettingsCard title="رسالة المغادرة">
          <ActionForm action={saveLeaveSettings}>
            <input name="guildId" type="hidden" value={guildId} />
            <CheckboxField defaultChecked={leave.enabled} label="تفعيل المغادرة" name="enabled" />
            <TextField
              defaultValue={leave.channelId ?? ''}
              label="معرّف قناة المغادرة"
              name="channelId"
            />
            <TextAreaField
              defaultValue={leave.messageContent}
              hint={PLACEHOLDER_HINT}
              label="نص الرسالة"
              maxLength={1800}
              name="messageContent"
            />
            <CheckboxField
              defaultChecked={leave.useEmbed}
              label="استخدام رسالة مضمّنة (Embed)"
              name="useEmbed"
            />
            <TextField
              defaultValue={leave.embedColor}
              label="لون الرسالة (#RRGGBB)"
              maxLength={7}
              name="embedColor"
            />
          </ActionForm>
        </SettingsCard>
      </div>
    </>
  );
}
