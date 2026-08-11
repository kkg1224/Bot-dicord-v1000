import type { Client } from 'discord.js';
import { toError } from '@nexus/core';
import type { ServiceContainer } from './container.js';

/** مهمة دورية تُنفَّذ على فترات ثابتة. */
export interface ScheduledTask {
  readonly key: string;
  readonly intervalMs: number;
  run(services: ServiceContainer, client: Client): Promise<void>;
}

/**
 * مجدول المهام الدورية: يشغّل المهام بفواصل زمنية
 * ويمنع تداخل التنفيذ عند تأخّر إحدى الدورات.
 */
export class TaskScheduler {
  private readonly timers: NodeJS.Timeout[] = [];
  private readonly running = new Set<string>();

  public constructor(
    private readonly services: ServiceContainer,
    private readonly client: Client,
  ) {}

  public start(tasks: readonly ScheduledTask[]): void {
    for (const task of tasks) {
      const timer = setInterval(() => {
        void this.execute(task);
      }, task.intervalMs);
      timer.unref();
      this.timers.push(timer);
      this.services.logger.info({ task: task.key }, 'تم تفعيل مهمة دورية');
    }
  }

  public stop(): void {
    for (const timer of this.timers) {
      clearInterval(timer);
    }
    this.timers.length = 0;
  }

  private async execute(task: ScheduledTask): Promise<void> {
    if (this.running.has(task.key)) {
      return;
    }
    this.running.add(task.key);
    try {
      await task.run(this.services, this.client);
    } catch (error) {
      this.services.logger.error(
        { task: task.key, message: toError(error).message },
        'فشل تنفيذ مهمة دورية',
      );
    } finally {
      this.running.delete(task.key);
    }
  }
}
