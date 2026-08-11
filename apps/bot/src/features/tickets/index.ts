import type { FeatureModule } from '../../core/feature.js';
import { ticketCommand } from './commands/ticket-command.js';
import {
  ticketClaimButton,
  ticketCloseButton,
  ticketCloseModal,
  ticketOpenButton,
} from './components/ticket-buttons.js';

/** ميزة نظام التذاكر. */
export const ticketsFeature: FeatureModule = {
  key: 'tickets',
  displayName: 'نظام التذاكر',
  commands: [ticketCommand],
  listeners: [],
  buttons: [ticketOpenButton, ticketClaimButton, ticketCloseButton],
  modals: [ticketCloseModal],
};
