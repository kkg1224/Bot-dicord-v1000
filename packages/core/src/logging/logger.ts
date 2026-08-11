import { pino, type Logger as PinoLogger } from 'pino';
import type { LogLevel } from '@nexus/config';

/** واجهة السجلّ المستخدمة في كامل المنصّة. */
export type Logger = PinoLogger;

export interface LoggerOptions {
  /** اسم الخدمة الذي يظهر في كل سطر سجلّ. */
  readonly serviceName: string;
  readonly level: LogLevel;
  /** تفعيل الإخراج المنسّق للقراءة البشرية في بيئة التطوير. */
  readonly prettyPrint: boolean;
  /**
   * السماح بنواقل pino العاملة في خيط منفصل.
   * تُعطَّل داخل Next.js لأن حزم الخادم المجمّعة لا تستطيع تحميل ملف العامل.
   */
  readonly allowWorkerTransport?: boolean;
}

/** الحقول التي تُخفى تلقائياً من السجلات حمايةً للأسرار. */
const REDACTED_PATHS: readonly string[] = [
  'token',
  '*.token',
  'password',
  '*.password',
  'authorization',
  '*.authorization',
  'clientSecret',
  '*.clientSecret',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
];

/** التحقق من إمكانية تشغيل ناقل pino في خيط عامل داخل بيئة التشغيل الحالية. */
function canUseWorkerTransport(options: LoggerOptions): boolean {
  if (options.allowWorkerTransport === false) {
    return false;
  }
  return process.env['NEXT_RUNTIME'] === undefined;
}

/** إنشاء سجلّ مركزي موحّد الشكل. */
export function createLogger(options: LoggerOptions): Logger {
  const useTransport = options.prettyPrint && canUseWorkerTransport(options);
  return pino({
    name: options.serviceName,
    level: options.level,
    redact: { paths: [...REDACTED_PATHS], censor: '[محجوب]' },
    formatters: {
      level: (label) => ({ level: label }),
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    ...(useTransport
      ? {
          transport: {
            target: 'pino/file',
            options: { destination: 1 },
          },
        }
      : {}),
  });
}

/** إنشاء سجلّ فرعي مرتبط بوحدة معيّنة. */
export function createModuleLogger(parent: Logger, moduleName: string): Logger {
  return parent.child({ module: moduleName });
}
