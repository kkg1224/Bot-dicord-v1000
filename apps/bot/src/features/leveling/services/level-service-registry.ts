import type { ServiceContainer } from '../../../core/container.js';
import { LevelService } from './level-service.js';

/**
 * نسخة واحدة من خدمة المستويات لكل عملية،
 * كي تبقى فترات الانتظار وكاش الإعدادات مشتركة بين الأوامر والأحداث.
 */
let sharedLevelService: LevelService | null = null;

export function getLevelService(services: ServiceContainer): LevelService {
  sharedLevelService ??= new LevelService(services);
  return sharedLevelService;
}
