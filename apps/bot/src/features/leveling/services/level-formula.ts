/**
 * منحنى المستويات: النقاط اللازمة تتزايد تدريجياً مع كل مستوى،
 * والصيغة ثابتة ومحسوبة رياضياً حتى تبقى النتيجة متوقّعة وقابلة للعكس.
 *
 * النقاط اللازمة للمستوى n = 5n² + 50n + 100 مجمّعة تصاعدياً.
 */

/** النقاط الإضافية اللازمة للانتقال من المستوى الحالي إلى الذي يليه. */
export function experienceForNextLevel(level: number): number {
  return 5 * level * level + 50 * level + 100;
}

/** إجمالي النقاط اللازمة لبلوغ مستوى معيّن انطلاقاً من الصفر. */
export function totalExperienceForLevel(level: number): number {
  let total = 0;
  for (let current = 0; current < level; current += 1) {
    total += experienceForNextLevel(current);
  }
  return total;
}

/** حساب المستوى المقابل لإجمالي نقاط. */
export function calculateLevel(totalExperience: number): number {
  let level = 0;
  let remaining = totalExperience;
  while (remaining >= experienceForNextLevel(level)) {
    remaining -= experienceForNextLevel(level);
    level += 1;
  }
  return level;
}

/** تقدّم العضو داخل مستواه الحالي (النقاط المحقّقة والمطلوبة). */
export interface LevelProgress {
  readonly level: number;
  readonly currentLevelXp: number;
  readonly requiredLevelXp: number;
  readonly percent: number;
}

/** حساب تقدّم العضو داخل مستواه الحالي. */
export function calculateProgress(totalExperience: number): LevelProgress {
  const level = calculateLevel(totalExperience);
  const consumed = totalExperienceForLevel(level);
  const currentLevelXp = totalExperience - consumed;
  const requiredLevelXp = experienceForNextLevel(level);
  return {
    level,
    currentLevelXp,
    requiredLevelXp,
    percent: Math.min(100, Math.round((currentLevelXp / requiredLevelXp) * 100)),
  };
}
