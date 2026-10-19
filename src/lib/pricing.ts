// Single place for prices (amounts in the currency's cents). Prices follow the buyer's country
// (Vercel's x-vercel-ip-country), with clean local prices where we picked a currency:
// - premium: rich countries pay ~10-15 % more than the euro zone, in their own currency
// - standard: 12,99 € in the euro zone, $14.99 for every country not listed
// Jokers ("what do I answer?" / "do I send this?", for report buyers) come in packs of 10: 4,99 € in the euro zone
// The portrait (2 to 5 chats in one report) is ~2.3x the report: 29,99 € in the euro zone
// - mid / low: poorer countries pay less, never under ~7 € (below that a report doesn't pay)
// Prices back on 19 Oct 2026 to those of before the 15 Oct price cut (c016912; the cut itself is 9e9ae62).
// The report's "reportWas" is shown struck through next to it as a launch offer (founder's choice, 19 Oct 2026,
// told that an EU struck price should be the lowest price applied in the previous 30 days, here 9,99 €).
// Countries left in dollars see Stripe's Adaptive Pricing (dashboard setting) convert the price
// into their own currency. scripts/check-prices.mjs prints every price in euros at today's rates.

export type Product = "report" | "followUp" | "portrait" | "jokers";
export type Price = { amount: number; currency: string };

type Zone = { currency: string; report: number; reportWas: number; reportLow: number; reportHigh: number; followUp: number; portrait: number; jokers: number; countries: string };

/**
 * Report price A/B test (lib/ab.ts): "low" and "high" are ~15 % around the regular launch price
 * (10,99 € / 14,99 € around 12,99 €); null is the regular price (no test, or a chat from before it).
 */
export type PriceArm = "low" | "high" | null;

const reportAmount = (zone: Zone, arm: PriceArm) => (arm === "low" ? zone.reportLow : arm === "high" ? zone.reportHigh : zone.report);

const ZONES = {
  // Premium
  gbp: { currency: "gbp", report: 1299, reportWas: 1699, reportLow: 1099, reportHigh: 1499, followUp: 999, portrait: 2999, jokers: 499, countries: "GB GG JE IM" },
  chf: { currency: "chf", report: 1390, reportWas: 1790, reportLow: 1190, reportHigh: 1590, followUp: 990, portrait: 3290, jokers: 490, countries: "CH LI" },
  usdPremium: { currency: "usd", report: 1699, reportWas: 2199, reportLow: 1499, reportHigh: 1999, followUp: 1199, portrait: 3899, jokers: 599, countries: "US PR SA QA KW BH OM IS" },
  aed: { currency: "aed", report: 5999, reportWas: 7999, reportLow: 4999, reportHigh: 6999, followUp: 4499, portrait: 13999, jokers: 1999, countries: "AE" },
  // Lowered on 13 Oct 2026 to about the euro price (an influencer's Canadian audience), lowered again on 15 Oct and back on 19 Oct
  cad: { currency: "cad", report: 1799, reportWas: 2499, reportLow: 1599, reportHigh: 1999, followUp: 1299, portrait: 3999, jokers: 599, countries: "CA" },
  aud: { currency: "aud", report: 2499, reportWas: 3299, reportLow: 2099, reportHigh: 2899, followUp: 1799, portrait: 5499, jokers: 799, countries: "AU" },
  nzd: { currency: "nzd", report: 2799, reportWas: 3699, reportLow: 2399, reportHigh: 3199, followUp: 1999, portrait: 5999, jokers: 849, countries: "NZ" },
  nok: { currency: "nok", report: 16900, reportWas: 21900, reportLow: 14900, reportHigh: 19900, followUp: 11900, portrait: 37900, jokers: 5900, countries: "NO" },
  sek: { currency: "sek", report: 16900, reportWas: 21900, reportLow: 14900, reportHigh: 19900, followUp: 11900, portrait: 37900, jokers: 5900, countries: "SE" },
  dkk: { currency: "dkk", report: 10900, reportWas: 13900, reportLow: 9900, reportHigh: 12900, followUp: 7900, portrait: 24900, jokers: 3900, countries: "DK FO GL" },
  ils: { currency: "ils", report: 4990, reportWas: 6490, reportLow: 4290, reportHigh: 5790, followUp: 3990, portrait: 11900, jokers: 1990, countries: "IL" },
  sgd: { currency: "sgd", report: 2199, reportWas: 2899, reportLow: 1899, reportHigh: 2499, followUp: 1599, portrait: 4999, jokers: 699, countries: "SG" },
  // Standard (euro zone + territories and microstates using the euro); `usd` below is the default
  eur: {
    currency: "eur",
    report: 1299,
    reportWas: 1699,
    reportLow: 1099,
    reportHigh: 1499,
    followUp: 949,
    portrait: 2999,
    jokers: 499,
    countries: "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC SM VA ME XK GP MQ GF RE YT PM BL MF",
  },
  usd: { currency: "usd", report: 1499, reportWas: 1999, reportLow: 1299, reportHigh: 1699, followUp: 999, portrait: 3499, jokers: 499, countries: "" },
  // Mid (~9 €)
  pln: { currency: "pln", report: 3999, reportWas: 5299, reportLow: 3399, reportHigh: 4599, followUp: 3299, portrait: 8999, jokers: 1999, countries: "PL" },
  czk: { currency: "czk", report: 22900, reportWas: 29900, reportLow: 19900, reportHigh: 26900, followUp: 17900, portrait: 49900, jokers: 12900, countries: "CZ" },
  ron: { currency: "ron", report: 4599, reportWas: 5999, reportLow: 3999, reportHigh: 5299, followUp: 3799, portrait: 9999, jokers: 2499, countries: "RO" },
  brl: { currency: "brl", report: 5490, reportWas: 7190, reportLow: 4690, reportHigh: 6290, followUp: 4490, portrait: 11990, jokers: 2490, countries: "BR" },
  mxn: { currency: "mxn", report: 19900, reportWas: 25900, reportLow: 16900, reportHigh: 22900, followUp: 15900, portrait: 44900, jokers: 9900, countries: "MX" },
  // Turkish lira, mid purchasing power (~9 € at 55 TRY/€ in Oct 2026). Inflation is high: recheck every few months
  try: { currency: "try", report: 49900, reportWas: 69900, reportLow: 42900, reportHigh: 57900, followUp: 39900, portrait: 119900, jokers: 19900, countries: "TR" },
  usdMid: {
    currency: "usd",
    report: 1099,
    reportWas: 1499,
    reportLow: 949,
    reportHigh: 1249,
    followUp: 899,
    portrait: 2499,
    jokers: 399,
    countries: "HU BG RS BA MK AL MD UA BY GE AM AZ KZ ZA AR CL CO PE UY EC CR PA DO GT JM TT MY TH CN JO LB IQ BW NA MU",
  },
  // Low: the floor (~7 €)
  usdLow: {
    currency: "usd",
    report: 849,
    reportWas: 1099,
    reportLow: 749,
    reportHigh: 999,
    followUp: 799,
    portrait: 1899,
    jokers: 299,
    countries: "IN PK BD LK NP PH ID VN KH LA MM MN KG UZ TJ AF YE EG MA DZ TN LY SD NG KE GH ET UG TZ RW SN CI CM CG CD BJ BF ML NE TG GN GA MG MZ ZM ZW MW AO SL LR GM HT BO PY HN NI SV VE CU",
  },
} satisfies Record<string, Zone>;

export type ZoneId = keyof typeof ZONES;

const BY_COUNTRY = new Map<string, ZoneId>(
  (Object.keys(ZONES) as ZoneId[]).flatMap((id) => ZONES[id].countries.split(" ").filter(Boolean).map((c) => [c, id] as const)),
);

/** Unknown country (local dev) counts as France */
export function zoneOf(country: string | null | undefined): ZoneId {
  return country ? (BY_COUNTRY.get(country.toUpperCase()) ?? "usd") : "eur";
}

export function priceOf(product: Product, country: string | null | undefined, arm: PriceArm = null): Price {
  const zone: Zone = ZONES[zoneOf(country)];
  return { amount: product === "report" ? reportAmount(zone, arm) : zone[product], currency: zone.currency };
}

/** The report at its launch price, with the regular price it will go back to */
export function reportLaunchOf(country: string | null | undefined, arm: PriceArm = null): Price & { was: number } {
  const zone: Zone = ZONES[zoneOf(country)];
  return { amount: reportAmount(zone, arm), currency: zone.currency, was: zone.reportWas };
}

/**
 * The portrait's price. Someone who really bought a report (card payment) gets that report's price
 * taken off, in the same currency: 29,99 € - 12,99 € = 17 €. During the price test, the report price of
 * the visitor's arm (what they were offered) is the one taken off.
 */
export function portraitPriceOf(country: string | null | undefined, boughtReport: boolean, arm: PriceArm = null): Price & { full: number; deducted: number } {
  const zone: Zone = ZONES[zoneOf(country)];
  const deducted = boughtReport ? reportAmount(zone, arm) : 0;
  return { amount: zone.portrait - deducted, currency: zone.currency, full: zone.portrait, deducted };
}

/** Every zone with its prices, for the admin and the price check script */
export const PRICE_ZONES: Record<ZoneId, Zone> = ZONES;

/** "12,99 €", "$14.99", and whole prices without decimals ("₺499", "199 Kč", "169 kr") */
export function formatMoney(cents: number, currency: string, intl: string) {
  const whole = cents % 100 === 0;
  return (cents / 100).toLocaleString(intl, { style: "currency", currency: currency.toUpperCase(), ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}) });
}
