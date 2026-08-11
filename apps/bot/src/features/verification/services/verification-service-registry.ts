import type { ServiceContainer } from '../../../core/container.js';
import { VerificationService } from './verification-service.js';

/** نسخة واحدة من خدمة التحقّق لكل عملية. */
let sharedVerificationService: VerificationService | null = null;

export function getVerificationService(services: ServiceContainer): VerificationService {
  sharedVerificationService ??= new VerificationService(services);
  return sharedVerificationService;
}
