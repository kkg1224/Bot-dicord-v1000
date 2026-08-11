import { createCacheStore, createLogger, type CacheStore, type Logger } from '@nexus/core';
import { createRepositories, getSharedPrismaClient, type RepositoryBundle } from '@nexus/database';
import { getDashboardConfig } from './config';

/** الاعتماديات المشتركة داخل مكوّنات الخادم وإجراءات الخادم. */
export interface DashboardServices {
  readonly repositories: RepositoryBundle;
  readonly cache: CacheStore;
  readonly logger: Logger;
}

const SERVICES_KEY = Symbol.for('nexus.dashboard.services');
type GlobalWithServices = typeof globalThis & { [SERVICES_KEY]?: DashboardServices };

/**
 * بناء الخدمات مرّة واحدة لكل عملية.
 * يُخزَّن المرجع عالمياً لتفادي تعدّد الاتصالات مع إعادة التحميل في بيئة التطوير.
 */
export function getServices(): DashboardServices {
  const globalScope = globalThis as GlobalWithServices;
  const existing = globalScope[SERVICES_KEY];
  if (existing !== undefined) {
    return existing;
  }

  const config = getDashboardConfig();
  const logger = createLogger({
    serviceName: 'nexus-dashboard',
    level: config.LOG_LEVEL,
    prettyPrint: config.NODE_ENV === 'development',
  });
  const prisma = getSharedPrismaClient({
    databaseUrl: config.DATABASE_URL,
    logQueries: false,
  });
  const services: DashboardServices = {
    repositories: createRepositories(prisma),
    cache: createCacheStore(config.REDIS_URL),
    logger,
  };
  globalScope[SERVICES_KEY] = services;
  return services;
}
