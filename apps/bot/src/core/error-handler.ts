import { isAppError, toError, type Logger, type Translator } from '@nexus/core';
import { RateLimitError, ValidationError, PermissionDeniedError, NotFoundError } from '@nexus/core';

/**
 * تحويل أي خطأ إلى رسالة عربية مناسبة للمستخدم،
 * مع تسجيل التفاصيل التقنية في السجلات فقط.
 */
export function describeErrorForUser(error: unknown, translator: Translator): string {
  if (error instanceof RateLimitError) {
    return translator.translate('common.error.rateLimited', {
      seconds: Math.ceil(error.retryAfterMs / 1000),
    });
  }
  if (error instanceof ValidationError) {
    return error.userMessage;
  }
  if (error instanceof PermissionDeniedError) {
    return error.userMessage;
  }
  if (error instanceof NotFoundError) {
    return error.userMessage;
  }
  if (isAppError(error)) {
    return error.userMessage;
  }
  return translator.translate('common.error.unexpected');
}

/** تسجيل الخطأ بالتفصيل مع سياق التنفيذ. */
export function logHandledError(
  logger: Logger,
  error: unknown,
  context: Readonly<Record<string, string | number | boolean | null>>,
): void {
  const normalized = toError(error);
  if (isAppError(error)) {
    logger.warn({ ...context, ...error.toLogObject() }, 'خطأ متوقّع أثناء التنفيذ');
    return;
  }
  logger.error(
    { ...context, message: normalized.message, stack: normalized.stack },
    'خطأ غير متوقّع أثناء التنفيذ',
  );
}
