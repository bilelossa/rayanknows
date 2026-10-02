import { DEFAULT_LOCALE, isLocale, LOCALE_META, type Locale } from "./locales";
import { MESSAGES, type Messages } from "./messages";

export * from "./locales";
export type { Messages };

/** Messages for a site language; any other value (a report language like "ar") falls back to English */
export function messages(locale: string | null | undefined): Messages {
  return MESSAGES[isLocale(locale) ? locale : DEFAULT_LOCALE];
}

export function siteLocale(locale: string | null | undefined): Locale {
  return isLocale(locale) ? locale : DEFAULT_LOCALE;
}

export function intlOf(locale: string | null | undefined) {
  return LOCALE_META[siteLocale(locale)].intl;
}

export const formatNumber = (locale: Locale, n: number) => n.toLocaleString(intlOf(locale));
