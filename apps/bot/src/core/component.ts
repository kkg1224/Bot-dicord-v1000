import type { ButtonInteraction, ModalSubmitInteraction } from 'discord.js';
import type { DiscordPermissionName, StaffRoleKey, Translator } from '@nexus/core';
import type { ServiceContainer } from './container.js';

/** الفاصل المستخدم داخل معرّف المكوّن لتخزين المعطيات. */
const CUSTOM_ID_SEPARATOR = ':';

/** بناء معرّف مكوّن من بادئة ومعطيات (مثال: `ticket:close:12`). */
export function buildCustomId(prefix: string, ...segments: readonly string[]): string {
  return [prefix, ...segments].join(CUSTOM_ID_SEPARATOR);
}

/** استخراج بادئة المكوّن ومعطياته من معرّفه. */
export function parseCustomId(customId: string): {
  readonly prefix: string;
  readonly segments: readonly string[];
} {
  const [prefix = '', ...segments] = customId.split(CUSTOM_ID_SEPARATOR);
  return { prefix, segments };
}

/** سياق تنفيذ مكوّن تفاعلي داخل خادم. */
export interface ComponentContext<TInteraction> {
  readonly interaction: TInteraction;
  readonly services: ServiceContainer;
  readonly translator: Translator;
  readonly guildId: string;
  /** المعطيات المخزّنة داخل معرّف المكوّن بعد البادئة. */
  readonly segments: readonly string[];
}

/** الخصائص المشتركة بين معالجات المكوّنات. */
interface ComponentHandlerBase {
  /** البادئة التي تُطابق معرّف المكوّن. */
  readonly customIdPrefix: string;
  /** الصلاحيات المطلوبة من المستخدم لاستخدام المكوّن. */
  readonly requiredUserPermissions: readonly DiscordPermissionName[];
  /** رتبة وظيفية بديلة تُغني عن صلاحية ديسكورد. */
  readonly staffRole?: StaffRoleKey;
  /** إخفاء الرد عن بقية الأعضاء. */
  readonly ephemeralReply: boolean;
  /** تأجيل الرد تلقائياً قبل التنفيذ. */
  readonly deferReply: boolean;
}

/** معالج ضغطة زر. */
export interface ButtonHandler extends ComponentHandlerBase {
  handle(context: ComponentContext<ButtonInteraction<'cached'>>): Promise<void>;
}

/** معالج إرسال نافذة إدخال (Modal). */
export interface ModalHandler extends ComponentHandlerBase {
  handle(context: ComponentContext<ModalSubmitInteraction<'cached'>>): Promise<void>;
}
