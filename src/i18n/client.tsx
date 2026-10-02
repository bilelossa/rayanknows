"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { LOCALE_META, type Locale } from "./locales";
import { MESSAGES } from "./messages";

const LocaleContext = createContext<Locale>("fr");

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  // The root layout isn't re-rendered when switching language client-side
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** Current language, its messages, its Intl tag and a path helper ("/start" -> "/de/start") */
export function useI18n() {
  const locale = useContext(LocaleContext);
  const intl = LOCALE_META[locale].intl;
  return {
    locale,
    t: MESSAGES[locale],
    intl,
    num: (n: number) => n.toLocaleString(intl),
    path: (p: string) => `/${locale}${p === "/" ? "" : p}`,
  };
}
