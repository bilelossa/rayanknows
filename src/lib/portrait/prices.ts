import "server-only";
import { LOCALE_META, type Locale } from "@/i18n/locales";
import { portraitPriceOf, priceOf } from "../pricing";
import { getSession } from "../session";
import { hasBoughtReport } from "../store";
import { visitor } from "../visitor";

export type PortraitPrices = {
  /** What this visitor would pay for a portrait, formatted in their currency */
  portrait: string;
  /** The full price when theirs has the report taken off, else null */
  full: string | null;
  /** The single report's price, which is also the deduction */
  report: string;
  bought: boolean;
};

/** Prices as this visitor sees them (country from Vercel, deduction from a real card payment) */
export async function portraitPrices(locale: Locale, opts: { bought?: boolean } = {}): Promise<PortraitPrices> {
  const country = (await visitor()).country;
  const session = await getSession();
  const bought = opts.bought ?? (session ? await hasBoughtReport({ ownerSession: session }) : false);
  const p = portraitPriceOf(country, bought);
  const report = priceOf("report", country);
  const money = (cents: number, currency: string) => (cents / 100).toLocaleString(LOCALE_META[locale].intl, { style: "currency", currency: currency.toUpperCase() });
  return { portrait: money(p.amount, p.currency), full: bought ? money(p.full, p.currency) : null, report: money(report.amount, report.currency), bought };
}
