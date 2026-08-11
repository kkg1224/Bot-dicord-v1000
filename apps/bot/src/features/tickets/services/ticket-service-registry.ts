import type { ServiceContainer } from '../../../core/container.js';
import { TicketService } from './ticket-service.js';

/** نسخة واحدة من خدمة التذاكر لكل عملية. */
let sharedTicketService: TicketService | null = null;

export function getTicketService(services: ServiceContainer): TicketService {
  sharedTicketService ??= new TicketService(services);
  return sharedTicketService;
}
