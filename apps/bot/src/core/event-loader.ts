import type { Client, ClientEvents } from 'discord.js';
import { toError } from '@nexus/core';
import type { ServiceContainer } from './container.js';
import type { CommandRegistry } from './command-registry.js';
import type { EventListener } from './event.js';

/** تنفيذ مستمع واحد مع احتواء أخطائه حتى لا تُسقط بقية المستمعين. */
async function runListener<TEvent extends keyof ClientEvents>(
  services: ServiceContainer,
  listener: EventListener<TEvent>,
  args: ClientEvents[TEvent],
): Promise<void> {
  try {
    await listener.handle(services, ...args);
  } catch (error) {
    const normalized = toError(error);
    services.logger.error(
      { event: String(listener.event), message: normalized.message, stack: normalized.stack },
      'فشل تنفيذ مستمع حدث',
    );
  }
}

/**
 * ربط كل مستمعي الميزات بعميل ديسكورد.
 * تُجمَّع المستمعون حسب الحدث وتُنفَّذ بالتسلسل حسب الأولوية،
 * فيعمل نظام الحماية قبل الترحيب والرتب التلقائية.
 */
export function registerEventListeners(
  client: Client,
  services: ServiceContainer,
  registry: CommandRegistry,
): void {
  const listenersByEvent = new Map<keyof ClientEvents, EventListener[]>();
  for (const listener of registry.getListeners()) {
    const group = listenersByEvent.get(listener.event) ?? [];
    group.push(listener);
    listenersByEvent.set(listener.event, group);
  }

  for (const [event, listeners] of listenersByEvent) {
    const onceListeners = listeners.filter((listener) => listener.once);
    const recurringListeners = listeners.filter((listener) => !listener.once);

    if (onceListeners.length > 0) {
      client.once(event, (...args: ClientEvents[typeof event]) => {
        void (async (): Promise<void> => {
          for (const listener of onceListeners) {
            await runListener(services, listener, args);
          }
        })();
      });
    }
    if (recurringListeners.length > 0) {
      client.on(event, (...args: ClientEvents[typeof event]) => {
        void (async (): Promise<void> => {
          for (const listener of recurringListeners) {
            await runListener(services, listener, args);
          }
        })();
      });
    }
  }
}
