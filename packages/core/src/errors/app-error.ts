/** رموز الأخطاء المعروفة داخل المنصّة. */
export const ERROR_CODES = {
  VALIDATION: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  RATE_LIMITED: 'RATE_LIMITED',
  EXTERNAL_SERVICE: 'EXTERNAL_SERVICE_ERROR',
  CONFIGURATION: 'CONFIGURATION_ERROR',
  UNEXPECTED: 'UNEXPECTED_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** بيانات إضافية آمنة للتسجيل (لا تحتوي أسراراً). */
export type ErrorContext = Readonly<Record<string, string | number | boolean | null>>;

export interface AppErrorOptions {
  /** رسالة موجّهة للمستخدم النهائي بالعربية. */
  readonly userMessage?: string;
  /** بيانات سياقية تُسجَّل في السجلات. */
  readonly context?: ErrorContext;
  /** الخطأ الأصلي إن وُجد. */
  readonly cause?: unknown;
}

/**
 * الخطأ الأساسي في المنصّة: كل الأخطاء المتوقّعة ترث منه
 * ليتمكّن معالج الأخطاء المركزي من التعامل معها بشكل موحّد.
 */
export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly userMessage: string;
  public readonly context: ErrorContext;
  public override readonly cause: unknown;

  public constructor(code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.userMessage = options.userMessage ?? message;
    this.context = options.context ?? {};
    this.cause = options.cause;
    Error.captureStackTrace(this, new.target);
  }

  /** تمثيل قابل للتسجيل دون كشف بيانات حسّاسة. */
  public toLogObject(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      context: this.context,
    };
  }
}

/** خطأ تحقّق من المدخلات. */
export class ValidationError extends AppError {
  public constructor(message: string, options: AppErrorOptions = {}) {
    super(ERROR_CODES.VALIDATION, message, options);
  }
}

/** خطأ عدم العثور على مورد. */
export class NotFoundError extends AppError {
  public constructor(message: string, options: AppErrorOptions = {}) {
    super(ERROR_CODES.NOT_FOUND, message, options);
  }
}

/** خطأ صلاحيات غير كافية. */
export class PermissionDeniedError extends AppError {
  public constructor(message: string, options: AppErrorOptions = {}) {
    super(ERROR_CODES.PERMISSION_DENIED, message, options);
  }
}

/** خطأ تجاوز حدّ الاستخدام. */
export class RateLimitError extends AppError {
  public readonly retryAfterMs: number;

  public constructor(message: string, retryAfterMs: number, options: AppErrorOptions = {}) {
    super(ERROR_CODES.RATE_LIMITED, message, options);
    this.retryAfterMs = retryAfterMs;
  }
}

/** خطأ في خدمة خارجية (ديسكورد، قاعدة البيانات، Redis...). */
export class ExternalServiceError extends AppError {
  public constructor(message: string, options: AppErrorOptions = {}) {
    super(ERROR_CODES.EXTERNAL_SERVICE, message, options);
  }
}

/** خطأ في الإعدادات أو البيئة. */
export class ConfigurationError extends AppError {
  public constructor(message: string, options: AppErrorOptions = {}) {
    super(ERROR_CODES.CONFIGURATION, message, options);
  }
}

/** تحويل أي قيمة ملتقطة في catch إلى خطأ من نوع Error. */
export function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  return new Error(typeof value === 'string' ? value : JSON.stringify(value));
}

/** هل الخطأ من أخطاء المنصّة المعروفة؟ */
export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
