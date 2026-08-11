import { notFound, redirect } from 'next/navigation';
import type { Guild } from '@nexus/database';
import { readSession, type SessionPayload } from './session';
import { getServices } from './services';

/** إجبار وجود جلسة صالحة، وإلّا التحويل إلى الصفحة الرئيسية. */
export async function requireSession(): Promise<SessionPayload> {
  const session = await readSession();
  if (session === null) {
    redirect('/');
  }
  return session;
}

/**
 * التحقق من أن المستخدم يملك صلاحية إدارة الخادم المطلوب.
 * يعتمد التحقق على قائمة الخوادم المحفوظة في الجلسة الموقّعة،
 * فلا يمكن للعميل تمرير معرّف خادم لا يملكه.
 */
export async function requireManagedGuild(guildId: string): Promise<{
  readonly session: SessionPayload;
  readonly guild: Guild;
}> {
  const session = await requireSession();
  if (!session.managedGuildIds.includes(guildId)) {
    notFound();
  }
  const guild = await getServices().repositories.guilds.findById(guildId);
  if (guild === null || !guild.isActive) {
    notFound();
  }
  return { session, guild };
}
