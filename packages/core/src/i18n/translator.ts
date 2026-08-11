import type { SupportedLocale } from '@nexus/config';
import { arabicMessages, type TranslationKey } from './messages.ar.js';
import { englishMessages } from './messages.en.js';

/** قيم التعويض داخل النص (مثل {user}). */
export type TranslationValues = Readonly<Record<string, string | number>>;

const CATALOGS: Readonly<Record<SupportedLocale, Readonly<Record<TranslationKey, string>>>> = {
  ar: arabicMessages,
  en: englishMessages,
};

/** تعويض المتغيّرات داخل النص بصيغة {name}. */
function interpolate(template: string, values: TranslationValues): string {
  return template.replace(/\{(\w+)\}/gu, (match, name: string) => {
    const value = values[name];
    return value === undefined ? match : String(value);
  });
}

/** المترجم: كائن بسيط مرتبط بلغة واحدة. */
export interface Translator {
  readonly locale: SupportedLocale;
  translate(key: TranslationKey, values?: TranslationValues): string;
}

/** إنشاء مترجم للغة محدّدة مع الرجوع للعربية عند غياب النص. */
export function createTranslator(locale: SupportedLocale): Translator {
  const catalog = CATALOGS[locale];
  return {
    locale,
    translate(key: TranslationKey, values: TranslationValues = {}): string {
      const template = catalog[key] ?? arabicMessages[key];
      return interpolate(template, values);
    },
  };
}

/** التحقق من أن نص اللغة مدعوم قبل استخدامه. */
export function isSupportedLocale(value: string): value is SupportedLocale {
  return value === 'ar' || value === 'en';
}
