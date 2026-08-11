import type { FeatureModule } from '../../core/feature.js';
import {
  messageDeleteLogListener,
  messageUpdateLogListener,
} from './listeners/message-log-listeners.js';
import {
  channelCreateLogListener,
  channelDeleteLogListener,
  memberUpdateLogListener,
  roleCreateLogListener,
  roleDeleteLogListener,
} from './listeners/server-log-listeners.js';
import { voiceLogListener } from './listeners/voice-log-listener.js';

/** ميزة السجلات الموسّعة (الرسائل والخادم والصوت والأعضاء). */
export const loggingFeature: FeatureModule = {
  key: 'logging',
  displayName: 'السجلات الموسّعة',
  commands: [],
  listeners: [
    messageDeleteLogListener,
    messageUpdateLogListener,
    channelCreateLogListener,
    channelDeleteLogListener,
    roleCreateLogListener,
    roleDeleteLogListener,
    memberUpdateLogListener,
    voiceLogListener,
  ],
};
