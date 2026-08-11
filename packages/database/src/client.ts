import { PrismaClient } from '@prisma/client';

export interface PrismaClientOptions {
  /** رابط الاتصال بقاعدة البيانات. */
  readonly databaseUrl: string;
  /** تفعيل سجلّ الاستعلامات في بيئة التطوير فقط. */
  readonly logQueries: boolean;
}

/**
 * إنشاء عميل Prisma بإعدادات موحّدة.
 * تُستخدم نسخة واحدة فقط لكل عملية تشغيل حفاظاً على تجمّع الاتصالات.
 */
export function createPrismaClient(options: PrismaClientOptions): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: options.databaseUrl } },
    log: options.logQueries ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });
}

/** مفتاح تخزين النسخة العامة لتفادي تعدّد الاتصالات أثناء إعادة التحميل الساخن. */
const GLOBAL_CLIENT_KEY = Symbol.for('nexus.prisma.client');

type GlobalWithPrisma = typeof globalThis & { [GLOBAL_CLIENT_KEY]?: PrismaClient };

/**
 * الحصول على نسخة مشتركة من عميل Prisma.
 * ضروري في Next.js حيث يُعاد تحميل الوحدات في بيئة التطوير.
 */
export function getSharedPrismaClient(options: PrismaClientOptions): PrismaClient {
  const globalScope = globalThis as GlobalWithPrisma;
  const existing = globalScope[GLOBAL_CLIENT_KEY];
  if (existing !== undefined) {
    return existing;
  }
  const client = createPrismaClient(options);
  globalScope[GLOBAL_CLIENT_KEY] = client;
  return client;
}
