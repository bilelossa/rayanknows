// Single place for prices (amounts in the currency's cents). Prices follow the buyer's country
// (Vercel's x-vercel-ip-country), with clean local prices where we picked a currency:
// - premium: rich countries pay ~10-15 % more than the euro zone, in their own currency
// - standard: 12,99 € in the euro zone, $14.99 for every country not listed
// - mid / low: poorer countries pay less, never under ~7 € (below that a report doesn't pay)
// Countries left in dollars see Stripe's Adaptive Pricing (dashboard setting) convert the price
// into their own currency. scripts/check-prices.mjs prints every price in euros at today's rates.

export type Product = "report" | "followUp";
export type Price = { amount: number; currency: string };

type Zone = { currency: string; report: number; followUp: number; countries: string };

const ZONES = {
  // Premium
  gbp: { currency: "gbp", report: 1299, followUp: 999, countries: "GB GG JE IM" },
  chf: { currency: "chf", report: 1390, followUp: 990, countries: "CH LI" },
  usdPremium: { currency: "usd", report: 1699, followUp: 1199, countries: "US PR SA QA KW BH OM IS" },
  aed: { currency: "aed", report: 5999, followUp: 4499, countries: "AE" },
  cad: { currency: "cad", report: 2299, followUp: 1599, countries: "CA" },
  aud: { currency: "aud", report: 2499, followUp: 1799, countries: "AU" },
  nzd: { currency: "nzd", report: 2799, followUp: 1999, countries: "NZ" },
  nok: { currency: "nok", report: 16900, followUp: 11900, countries: "NO" },
  sek: { currency: "sek", report: 16900, followUp: 11900, countries: "SE" },
  dkk: { currency: "dkk", report: 10900, followUp: 7900, countries: "DK FO GL" },
  ils: { currency: "ils", report: 4990, followUp: 3990, countries: "IL" },
  sgd: { currency: "sgd", report: 2199, followUp: 1599, countries: "SG" },
  // Standard (euro zone + territories and microstates using the euro); `usd` below is the default
  eur: {
    currency: "eur",
    report: 1299,
    followUp: 949,
    countries: "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC SM VA ME XK GP MQ GF RE YT PM BL MF",
  },
  usd: { currency: "usd", report: 1499, followUp: 999, countries: "" },
  // Mid (~9 €)
  pln: { currency: "pln", report: 3999, followUp: 3299, countries: "PL" },
  czk: { currency: "czk", report: 22900, followUp: 17900, countries: "CZ" },
  ron: { currency: "ron", report: 4599, followUp: 3799, countries: "RO" },
  brl: { currency: "brl", report: 5490, followUp: 4490, countries: "BR" },
  mxn: { currency: "mxn", report: 19900, followUp: 15900, countries: "MX" },
  usdMid: {
    currency: "usd",
    report: 1099,
    followUp: 899,
    countries: "HU BG RS BA MK AL MD UA BY GE AM AZ KZ TR ZA AR CL CO PE UY EC CR PA DO GT JM TT MY TH CN JO LB IQ BW NA MU",
  },
  // Low: the floor (~7 €)
  usdLow: {
    currency: "usd",
    report: 849,
    followUp: 799,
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

export function priceOf(product: Product, country: string | null | undefined): Price {
  const zone = ZONES[zoneOf(country)];
  return { amount: zone[product], currency: zone.currency };
}

/** Every zone with its prices, for the admin and the price check script */
export const PRICE_ZONES: Record<ZoneId, Zone> = ZONES;
