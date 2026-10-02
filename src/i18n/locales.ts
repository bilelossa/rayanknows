// Site languages. The report itself can be written in more languages (REPORT_LANGS).

export const LOCALES = ["fr", "en", "es", "it", "pt", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "rk_lang";

export const LOCALE_META: Record<Locale, { name: string; flag: string; intl: string }> = {
  fr: { name: "Français", flag: "🇫🇷", intl: "fr-FR" },
  en: { name: "English", flag: "🇬🇧", intl: "en-GB" },
  es: { name: "Español", flag: "🇪🇸", intl: "es-ES" },
  it: { name: "Italiano", flag: "🇮🇹", intl: "it-IT" },
  pt: { name: "Português", flag: "🇧🇷", intl: "pt-BR" },
  de: { name: "Deutsch", flag: "🇩🇪", intl: "de-DE" },
};

export const isLocale = (value: string | null | undefined): value is Locale => !!value && (LOCALES as readonly string[]).includes(value);

/** Country (ISO 3166) -> site language, when the browser's languages don't match any of ours */
const COUNTRY_LOCALE: Record<string, Locale> = {
  FR: "fr", BE: "fr", LU: "fr", MC: "fr", MA: "fr", DZ: "fr", TN: "fr", SN: "fr", CI: "fr",
  ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es", VE: "es", EC: "es", UY: "es", BO: "es", PY: "es",
  IT: "it", SM: "it", VA: "it",
  PT: "pt", BR: "pt", AO: "pt", MZ: "pt",
  DE: "de", AT: "de", CH: "de", LI: "de",
};

/**
 * First visit: the browser's language wins (a Flemish Belgian gets English or German, not French),
 * then the country, then English. A language picked before (cookie) always wins.
 */
export function pickLocale(opts: { cookie?: string | null; acceptLanguage?: string | null; country?: string | null }): Locale {
  if (isLocale(opts.cookie)) return opts.cookie;
  const wanted = (opts.acceptLanguage ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .filter((x) => x.lang && x.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { lang } of wanted) if (isLocale(lang)) return lang;
  const byCountry = opts.country ? COUNTRY_LOCALE[opts.country.toUpperCase()] : undefined;
  return byCountry ?? DEFAULT_LOCALE;
}

/** "/c/123" -> "/de/c/123" */
export const localePath = (locale: Locale, path: string) => `/${locale}${path === "/" ? "" : path}`;
