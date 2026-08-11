import { existsSync } from 'node:fs';
import { dirname, join, parse } from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

/**
 * البحث عن أقرب ملف `.env` انطلاقاً من مجلد العملية وصعوداً حتى جذر القرص،
 * كي يعمل التطبيق سواء شُغِّل من جذر المستودع أو من داخل مجلد تطبيق فرعي.
 */
function findNearestEnvFile(startDirectory: string): string | undefined {
  const rootDirectory = parse(startDirectory).root;
  let currentDirectory = startDirectory;
  for (;;) {
    const candidate = join(currentDirectory, '.env');
    if (existsSync(candidate)) {
      return candidate;
    }
    if (currentDirectory === rootDirectory) {
      return undefined;
    }
    currentDirectory = dirname(currentDirectory);
  }
}

/**
 * تحميل ملف البيئة `.env` مرّة واحدة فقط عند أول استدعاء.
 * لا تُقرأ الأسرار من أي مصدر آخر التزاماً بسياسة الأمان.
 */
let dotenvLoaded = false;
function ensureDotenvLoaded(envFilePath?: string): void {
  if (dotenvLoaded) {
    return;
  }
  const resolvedPath = envFilePath ?? findNearestEnvFile(process.cwd());
  loadDotenv(resolvedPath === undefined ? {} : { path: resolvedPath });
  dotenvLoaded = true;
}

/** أنماط بيئة التشغيل المدعومة. */
export const ENVIRONMENTS = ['development', 'test', 'production'] as const;
export type Environment = (typeof ENVIRONMENTS)[number];

/** مستويات السجلات المدعومة. */
export const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

/** اللغات المدعومة في المنصّة. */
export const SUPPORTED_LOCALES = ['ar', 'en'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

/** مُتحقِّق من صحة معرّف ديسكورد (Snowflake). */
const discordSnowflakeSchema = z
  .string()
  .regex(/^\d{17,20}$/u, 'معرّف ديسكورد غير صالح: يجب أن يتكوّن من 17 إلى 20 رقماً');

/** تحويل قائمة معرّفات مفصولة بفواصل إلى مصفوفة نظيفة. */
const snowflakeListSchema = z
  .string()
  .optional()
  .transform((rawValue) =>
    (rawValue ?? '')
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0),
  )
  .pipe(z.array(discordSnowflakeSchema));

/** الإعدادات المشتركة بين البوت ولوحة التحكم. */
const sharedEnvSchema = z.object({
  NODE_ENV: z.enum(ENVIRONMENTS).default('development'),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  DEFAULT_LOCALE: z.enum(SUPPORTED_LOCALES).default('ar'),
  DATABASE_URL: z.string().url('DATABASE_URL يجب أن يكون رابط اتصال صالحاً'),
  REDIS_URL: z
    .string()
    .url('REDIS_URL يجب أن يكون رابطاً صالحاً')
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

/** إعدادات البوت. */
const botEnvSchema = sharedEnvSchema.extend({
  DISCORD_TOKEN: z.string().min(50, 'توكن البوت غير صالح'),
  DISCORD_CLIENT_ID: discordSnowflakeSchema,
  DISCORD_DEV_GUILD_ID: discordSnowflakeSchema
    .optional()
    .or(z.literal('').transform(() => undefined)),
  DISCORD_OWNER_IDS: snowflakeListSchema,
});

/** إعدادات لوحة التحكم. */
const dashboardEnvSchema = sharedEnvSchema.extend({
  DISCORD_CLIENT_ID: discordSnowflakeSchema,
  DISCORD_CLIENT_SECRET: z.string().min(10, 'سر تطبيق ديسكورد غير صالح'),
  DASHBOARD_URL: z.string().url('DASHBOARD_URL يجب أن يكون رابطاً صالحاً'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET يجب ألّا يقل عن 32 حرفاً'),
});

export type SharedConfig = Readonly<z.infer<typeof sharedEnvSchema>>;
export type BotConfig = Readonly<z.infer<typeof botEnvSchema>>;
export type DashboardConfig = Readonly<z.infer<typeof dashboardEnvSchema>>;

/** خطأ يُرمى عند فشل التحقق من متغيّرات البيئة. */
export class EnvironmentValidationError extends Error {
  public constructor(public readonly issues: readonly string[]) {
    super(`فشل التحقق من متغيّرات البيئة:\n- ${issues.join('\n- ')}`);
    this.name = 'EnvironmentValidationError';
  }
}

/** تحويل أخطاء zod إلى رسائل عربية مقروءة. */
function formatIssues(error: z.ZodError): readonly string[] {
  return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

function parseWith<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  source: NodeJS.ProcessEnv,
): z.infer<TSchema> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new EnvironmentValidationError(formatIssues(result.error));
  }
  return result.data;
}

let cachedBotConfig: BotConfig | undefined;
let cachedDashboardConfig: DashboardConfig | undefined;

/** قراءة إعدادات البوت والتحقق منها (مع تخزينها مؤقتاً بعد أول نجاح). */
export function loadBotConfig(envFilePath?: string): BotConfig {
  if (cachedBotConfig !== undefined) {
    return cachedBotConfig;
  }
  ensureDotenvLoaded(envFilePath);
  cachedBotConfig = Object.freeze(parseWith(botEnvSchema, process.env));
  return cachedBotConfig;
}

/** قراءة إعدادات لوحة التحكم والتحقق منها. */
export function loadDashboardConfig(envFilePath?: string): DashboardConfig {
  if (cachedDashboardConfig !== undefined) {
    return cachedDashboardConfig;
  }
  ensureDotenvLoaded(envFilePath);
  cachedDashboardConfig = Object.freeze(parseWith(dashboardEnvSchema, process.env));
  return cachedDashboardConfig;
}

/** إعادة تعيين الكاش الداخلي — مخصّص للاختبارات فقط. */
export function resetConfigCache(): void {
  cachedBotConfig = undefined;
  cachedDashboardConfig = undefined;
  dotenvLoaded = false;
}
