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
import { removeLevelReward, saveLevelReward, saveLevelSettings } from './actions';

/** خيارات وضع إعلان الترقية. */
const ANNOUNCEMENT_OPTIONS: readonly (readonly [string, string])[] = [
  ['DISABLED', 'بلا إعلان'],
  ['CURRENT_CHANNEL', 'في القناة الحالية'],
  ['DEDICATED_CHANNEL', 'في قناة مخصصة'],
  ['DIRECT_MESSAGE', 'رسالة خاصة'],
];

/** صفحة ضبط نظام المستويات ومكافآت الرتب ولوحة الصدارة. */
export default async function LevelingPage({
  params,
}: {
  readonly params: Promise<{ readonly guildId: string }>;
}) {
  const { guildId } = await params;
  await requireManagedGuild(guildId);
  const { repositories } = getServices();
  const [settings, rewards, leaderboard] = await Promise.all([
    repositories.levels.getSettings(guildId),
    repositories.levels.listRewards(guildId),
    repositories.levels.getLeaderboard(guildId, 10),
  ]);

  return (
    <>
      <PageHeader
        description="امنح أعضاءك نقاط خبرة على النشاط النصي والصوتي، مع مكافآت رتب تلقائية."
        title="نظام المستويات"
      />
      <div className="space-y-6">
        <SettingsCard title="الإعدادات">
          <ActionForm action={saveLevelSettings}>
            <input name="guildId" type="hidden" value={guildId} />
            <CheckboxField
              defaultChecked={settings.enabled}
              label="تفعيل نظام المستويات"
              name="enabled"
            />
            <NumberField
              defaultValue={settings.minXpPerMessage}
              label="أقل نقاط للرسالة"
              max={500}
              min={1}
              name="minXpPerMessage"
            />
            <NumberField
              defaultValue={settings.maxXpPerMessage}
              label="أعلى نقاط للرسالة"
              max={500}
              min={1}
              name="maxXpPerMessage"
            />
            <NumberField
              defaultValue={settings.messageCooldownSeconds}
              label="فترة الانتظار بين رسالتين (ثانية)"
              max={3600}
              min={0}
              name="messageCooldownSeconds"
            />
            <NumberField
              defaultValue={settings.voiceXpPerMinute}
              label="نقاط الدقيقة الصوتية (0 = معطّل)"
              max={100}
              min={0}
              name="voiceXpPerMinute"
            />
            <NumberField
              defaultValue={settings.multiplierPercent}
              label="معامل المضاعفة (%)"
              max={500}
              min={1}
              name="multiplierPercent"
            />
            <SelectField
              defaultValue={settings.announcementMode}
              label="وضع إعلان الترقية"
              name="announcementMode"
              options={ANNOUNCEMENT_OPTIONS}
            />
            <TextField
              defaultValue={settings.announcementChannelId ?? ''}
              label="معرّف قناة الإعلان"
              name="announcementChannelId"
            />
            <TextAreaField
              defaultValue={settings.announcementTemplate}
              hint="المتغيرات المتاحة: {user} و{level}"
              label="نص إعلان الترقية"
              maxLength={400}
              name="announcementTemplate"
            />
            <CheckboxField
              defaultChecked={settings.stackRewards}
              label="الاحتفاظ بمكافآت المستويات السابقة"
              name="stackRewards"
            />
            <TextField
              defaultValue={settings.ignoredChannelIds.join(', ')}
              hint="معرّفات مفصولة بفواصل"
              label="القنوات المستثناة"
              name="ignoredChannelIds"
            />
            <TextField
              defaultValue={settings.ignoredRoleIds.join(', ')}
              hint="معرّفات مفصولة بفواصل"
              label="الرتب المستثناة"
              name="ignoredRoleIds"
            />
          </ActionForm>
        </SettingsCard>

        <SettingsCard title="إضافة مكافأة رتبة">
          <ActionForm action={saveLevelReward} submitLabel="حفظ المكافأة">
            <input name="guildId" type="hidden" value={guildId} />
            <NumberField defaultValue={5} label="المستوى" max={500} min={1} name="level" />
            <TextField label="معرّف الرتبة" name="roleId" />
          </ActionForm>
        </SettingsCard>

        <SettingsCard title="المكافآت الحالية">
          {rewards.length === 0 ? (
            <p className="text-sm text-slate-400">لا توجد مكافآت مُعدّة.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {rewards.map((reward) => (
                <li
                  className="flex items-center justify-between rounded-lg bg-surface px-3 py-2"
                  key={reward.level}
                >
                  <span>
                    المستوى {reward.level} ← رتبة <code>{reward.roleId}</code>
                  </span>
                  <ActionForm action={removeLevelReward} submitLabel="إزالة">
                    <input name="guildId" type="hidden" value={guildId} />
                    <input name="level" type="hidden" value={reward.level} />
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </SettingsCard>

        <SettingsCard title="لوحة الصدارة">
          {leaderboard.length === 0 ? (
            <p className="text-sm text-slate-400">لا توجد نقاط مسجّلة بعد.</p>
          ) : (
            <ol className="space-y-2 text-sm">
              {leaderboard.map((entry) => (
                <li className="rounded-lg bg-surface px-3 py-2" key={entry.userId}>
                  <span className="font-semibold">#{entry.rank}</span>
                  <span className="mx-2 text-slate-500">•</span>
                  <code>{entry.userId}</code>
                  <span className="mx-2 text-slate-500">•</span>
                  المستوى {entry.level} — {entry.xp} نقطة
                </li>
              ))}
            </ol>
          )}
        </SettingsCard>
      </div>
    </>
  );
}
