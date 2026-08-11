import type { ServiceContainer } from '../../../core/container.js';
import { RaidGuard } from './raid-guard.js';

/**
 * نسخة واحدة من حارس الاجتياح لكل عملية،
 * لأن نافذة رصد الانضمامات يجب أن تكون مشتركة بين الأحداث والمهام الدورية.
 */
let sharedRaidGuard: RaidGuard | null = null;

export function getRaidGuard(services: ServiceContainer): RaidGuard {
  sharedRaidGuard ??= new RaidGuard(services);
  return sharedRaidGuard;
}
