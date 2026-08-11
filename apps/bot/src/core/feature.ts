import type { EventListener } from './event.js';
import type { SlashCommand } from './command.js';
import type { ButtonHandler, ModalHandler } from './component.js';

/** وحدة ميزة مستقلّة: أوامرها وأحداثها معاً (تنظيم حسب الميزة). */
export interface FeatureModule {
  /** المعرّف الفريد للميزة. */
  readonly key: string;
  /** الاسم العربي المعروض في السجلات. */
  readonly displayName: string;
  readonly commands: readonly SlashCommand[];
  readonly listeners: readonly EventListener[];
  /** معالجات الأزرار الخاصة بالميزة. */
  readonly buttons?: readonly ButtonHandler[];
  /** معالجات نوافذ الإدخال الخاصة بالميزة. */
  readonly modals?: readonly ModalHandler[];
}
