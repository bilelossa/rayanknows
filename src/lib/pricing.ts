// Single place for prices (amounts in cents). Two zones only, on purpose: 12,99 € ≈ $14.99,
// so a VPN or a foreign card never buys a meaningfully cheaper report.
// Outside the euro zone Stripe's Adaptive Pricing (dashboard setting) shows the dollar price
// converted into the buyer's own currency (£, CHF, R$, kr…).

export type Currency = "eur" | "usd";
export type Product = "report" | "followUp";

const AMOUNTS: Record<Currency, Record<Product, number>> = {
  eur: { report: 1299, followUp: 949 },
  usd: { report: 1499, followUp: 999 },
};

/** Countries that pay in euros (euro zone + microstates using the euro) */
const EURO = new Set(
  "AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC SM VA ME XK GP MQ GF RE YT PM BL MF".split(" "),
);

/** From Vercel's x-vercel-ip-country header; unknown (local dev) counts as euro */
export function currencyFor(country: string | null | undefined): Currency {
  return !country || EURO.has(country.toUpperCase()) ? "eur" : "usd";
}

export function priceOf(product: Product, currency: Currency) {
  return { amount: AMOUNTS[currency][product], currency };
}

/** "12,99 €", "€12.99", "US$14.99", "US$ 14,99"… (dollars always say US$, so nobody mistakes them for R$ or CA$) */
export function priceLabel(price: { amount: number; currency: string }, intl: string) {
  return (price.amount / 100).toLocaleString(intl, {
    style: "currency",
    currency: price.currency.toUpperCase(),
    currencyDisplay: price.currency === "eur" ? "narrowSymbol" : "symbol",
  });
}
