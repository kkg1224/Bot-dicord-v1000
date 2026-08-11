import type { Guild, GuildMember } from 'discord.js';

/** قائمة المتغيّرات المدعومة داخل نصوص الترحيب والمغادرة. */
export const SUPPORTED_PLACEHOLDERS = [
  '{user}',
  '{user.mention}',
  '{user.name}',
  '{user.id}',
  '{server}',
  '{server.id}',
  '{memberCount}',
] as const;

export interface PlaceholderContext {
  readonly member: GuildMember;
  readonly guild: Guild;
  readonly memberCount: number;
}

/** استبدال المتغيّرات داخل النص بقيمها الفعلية. */
export function applyPlaceholders(template: string, context: PlaceholderContext): string {
  const replacements: Readonly<Record<string, string>> = {
    '{user}': context.member.user.username,
    '{user.mention}': context.member.toString(),
    '{user.name}': context.member.displayName,
    '{user.id}': context.member.id,
    '{server}': context.guild.name,
    '{server.id}': context.guild.id,
    '{memberCount}': String(context.memberCount),
  };
  return Object.entries(replacements).reduce(
    (text, [placeholder, value]) => text.split(placeholder).join(value),
    template,
  );
}
