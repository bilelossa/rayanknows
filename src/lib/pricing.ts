// Single place for prices (amounts in the currency's cents). Prices follow the buyer's country
// (Vercel's x-vercel-ip-country), with clean local prices where we picked a currency:
// - premium: rich countries pay ~10-15 % more than the euro zone, in their own currency
// - standard: 9,99 € in the euro zone, $11.99 for every country not listed
// Jokers ("what do I answer?" / "do I send this?", for report buyers) come in packs of 10: 3,99 € in the euro zone
// The portrait (2 to 5 chats in one report) is ~2.5x the report: 24,99 € in the euro zone
// - mid / low: poorer countries pay less, never under ~7 € (below that a report doesn't pay)
// Price cut of 15 Oct 2026 (founder's test: is the price what stops buyers? and be cheaper than Brandon):
// ~-20-25 % in premium and standard zones, -10 % on the report in mid zones, low zone unchanged. The prices
// from before are kept in git (c016912). "reportWas" equals the report: no struck price, since an EU struck
// price must be the lowest price really applied in the previous 30 days.
// Countries left in dollars see Stripe's Adaptive Pricing (dashboard setting) convert the price
// into their own currency. scripts/check-prices.mjs prints every price in euros at today's rates.

export type Product = "report" | "followUp" | "portrait" | "jokers";
export type Price = { amount: number; currency: string };

type Zone = { currency: string; report: number; reportWas: number; reportLow: number; reportHigh: number; followUp: number; portrait: number; jokers: number; countries: string };

/**
 * Report price A/B test (lib/ab.ts): "low" and "high" are ~15 % around the regular launch price
 * (8,49 € / 11,49 € around 9,99 €); null is the regular price (no test, or a chat from before it).
 */
export type PriceArm = "low" | "high" | null;

const reportAmount = (zone: Zone, arm: PriceArm) => (arm === "low" ? zone.reportLow : arm === "high" ? zone.reportHigh : zone.report);

const ZONES = {
  // Premium
  gbp: { currency: "gbp", report: 999, reportWas: 999, reportLow: 849, reportHigh: 1149, followUp: 749, portrait: 2499, jokers: 399, countries: "GB GG JE IM" },
  chf: { currency: "chf", report: 1090, reportWas: 1090, reportLow: 990, reportHigh: 1290, followUp: 790, portrait: 2790, jokers: 390, countries: "CH LI" },
  usdPremium: { currency: "usd", report: 1299, reportWas: 1299, reportLow: 1099, reportHigh: 1499, followUp: 899, portrait: 3199, jokers: 499, countries: "US PR SA QA KW BH OM IS" },
  aed: { currency: "aed", report: 4499, reportWas: 4499, reportLow: 3999, reportHigh: 4999, followUp: 3299, portrait: 11499, jokers: 1599, countries: "AE" },
  // Lowered on 13 Oct 2026 to about the euro price (an influencer's Canadian audience), again with every zone on 15 Oct
  cad: { currency: "cad", report: 1499, reportWas: 1499, reportLow: 1299, reportHigh: 1699, followUp: 1199, portrait: 3499, jokers: 499, countries: "CA" },
  aud: { currency: "aud", report: 1899, reportWas: 1899, reportLow: 1599, reportHigh: 2199, followUp: 1399, portrait: 4499, jokers: 649, countries: "AU" },
  nzd: { currency: "nzd", report: 2099, reportWas: 2099, reportLow: 1799, reportHigh: 2399, followUp: 1599, portrait: 4899, jokers: 699, countries: "NZ" },
  nok: { currency: "nok", report: 12900, reportWas: 12900, reportLow: 10900, reportHigh: 14900, followUp: 8900, portrait: 30900, jokers: 4500, countries: "NO" },
  sek: { currency: "sek", report: 12900, reportWas: 12900, reportLow: 10900, reportHigh: 14900, followUp: 8900, portrait: 30900, jokers: 4500, countries: "SE" },
  dkk: { currency: "dkk", report: 7900, reportWas: 7900, reportLow: 6900, reportHigh: 8900, followUp: 5900, portrait: 19900, jokers: 2900, countries: "DK FO GL" },
  ils: { currency: "ils", report: 3990, reportWas: 3990, reportLow: 3490, reportHigh: 4490, followUp: 2990, portrait: 9900, jokers: 1590, countries: "IL" },
  sgd: { currency: "sgd", report: 1699, reportWas: 1699, reportLow: 1499, reportHigh: 1899, followUp: 1199, portrait: 4099, jokers: 549, countries: "SG" },
  // Standard (euro zone + territories and microstates using the euro); `usd` below is the default
  eur: {
    currency: "eur",
    report: 999,
    reportWas: 999,
    reportLow: 849,
    reportHigh: 1149,
    followUp: 749,
    portrait: 2499,
    jokers: 399,
    countries: "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC SM VA ME XK GP MQ GF RE YT PM BL MF",
  },
  usd: { currency: "usd", report: 1199, reportWas: 1199, reportLow: 999, reportHigh: 1399, followUp: 849, portrait: 2899, jokers: 399, countries: "" },
  // Mid (~9 €)
  pln: { currency: "pln", report: 3599, reportWas: 3599, reportLow: 3099, reportHigh: 3999, followUp: 3299, portrait: 8999, jokers: 1999, countries: "PL" },
  czk: { currency: "czk", report: 19900, reportWas: 19900, reportLow: 17900, reportHigh: 22900, followUp: 17900, portrait: 49900, jokers: 12900, countries: "CZ" },
  ron: { currency: "ron", report: 4199, reportWas: 4199, reportLow: 3799, reportHigh: 4599, followUp: 3799, portrait: 9999, jokers: 2499, countries: "RO" },
  brl: { currency: "brl", report: 4990, reportWas: 4990, reportLow: 4290, reportHigh: 5490, followUp: 4490, portrait: 11990, jokers: 2490, countries: "BR" },
  mxn: { currency: "mxn", report: 17900, reportWas: 17900, reportLow: 15900, reportHigh: 19900, followUp: 15900, portrait: 44900, jokers: 9900, countries: "MX" },
  // Turkish lira, mid purchasing power (~9 € at 55 TRY/€ in Oct 2026). Inflation is high: recheck every few months
  try: { currency: "try", report: 44900, reportWas: 44900, reportLow: 39900, reportHigh: 49900, followUp: 39900, portrait: 119900, jokers: 19900, countries: "TR" },
  usdMid: {
    currency: "usd",
    report: 999,
    reportWas: 999,
    reportLow: 899,
    reportHigh: 1099,
    followUp: 899,
    portrait: 2499,
    jokers: 399,
    countries: "HU BG RS BA MK AL MD UA BY GE AM AZ KZ ZA AR CL CO PE UY EC CR PA DO GT JM TT MY TH CN JO LB IQ BW NA MU",
  },
  // Low: the floor (~7 €)
  usdLow: {
    currency: "usd",
    report: 849,
    reportWas: 849,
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
 * taken off, in the same currency: 24,99 € - 9,99 € = 15 €. During the price test, the report price of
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
