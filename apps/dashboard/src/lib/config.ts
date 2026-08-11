import { loadDashboardConfig, type DashboardConfig } from '@nexus/config';

/**
 * إعدادات لوحة التحكم بعد التحقق منها.
 * تُقرأ مرّة واحدة لكل عملية تشغيل.
 */
export function getDashboardConfig(): DashboardConfig {
  return loadDashboardConfig();
}
