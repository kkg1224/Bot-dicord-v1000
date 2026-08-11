import type { ClientEvents } from 'discord.js';
import type { ServiceContainer } from './container.js';

/** أولوية تنفيذ المستمع: الأصغر يُنفَّذ أولاً (الحماية قبل الترحيب). */
export const EVENT_PRIORITY = {
  PROTECTION: 10,
  PERSISTENCE: 20,
  FEATURE: 30,
} as const;

export type EventPriority = (typeof EVENT_PRIORITY)[keyof typeof EVENT_PRIORITY];

/** تعريف مستمع حدث مرتبط بأحد أحداث discord.js. */
export interface EventListener<TEvent extends keyof ClientEvents = keyof ClientEvents> {
  readonly event: TEvent;
  /** تنفيذ لمرّة واحدة فقط (مثل حدث الجاهزية). */
  readonly once: boolean;
  readonly priority: EventPriority;
  handle(services: ServiceContainer, ...args: ClientEvents[TEvent]): Promise<void>;
}

/** مساعد لتعريف المستمعين مع الحفاظ على استدلال الأنواع. */
export function defineEventListener<TEvent extends keyof ClientEvents>(
  listener: EventListener<TEvent>,
): EventListener<TEvent> {
  return listener;
}
