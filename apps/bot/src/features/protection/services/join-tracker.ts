/** سجلّ انضمام واحد داخل النافذة الزمنية. */
interface JoinEntry {
  readonly userId: string;
  readonly at: number;
}

/**
 * متتبّع الانضمامات: نافذة زمنية منزلقة في الذاكرة لكل خادم.
 * يُحتفظ بها داخل العملية لأن الرصد يجب أن يكون فورياً بلا نداءات شبكة.
 */
export class JoinTracker {
  private readonly entriesByGuild = new Map<string, JoinEntry[]>();

  /** تسجيل انضمام وإرجاع الأعضاء الذين انضموا داخل النافذة. */
  public record(guildId: string, userId: string, windowMs: number): readonly string[] {
    const now = Date.now();
    const existing = this.entriesByGuild.get(guildId) ?? [];
    const withinWindow = existing.filter((entry) => now - entry.at <= windowMs);
    withinWindow.push({ userId, at: now });
    this.entriesByGuild.set(guildId, withinWindow);
    return withinWindow.map((entry) => entry.userId);
  }

  /** تفريغ النافذة بعد تنفيذ إجراء حماية لمنع تكرار المعالجة. */
  public reset(guildId: string): void {
    this.entriesByGuild.delete(guildId);
  }
}
