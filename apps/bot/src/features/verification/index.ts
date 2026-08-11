import type { FeatureModule } from '../../core/feature.js';
import { verificationCommand } from './commands/verification-command.js';
import {
  verificationCaptchaModal,
  verificationStartButton,
} from './components/verification-components.js';

/** ميزة نظام التحقّق من الأعضاء. */
export const verificationFeature: FeatureModule = {
  key: 'verification',
  displayName: 'نظام التحقّق',
  commands: [verificationCommand],
  listeners: [],
  buttons: [verificationStartButton],
  modals: [verificationCaptchaModal],
};
