import "server-only";
import { after } from "next/server";
import Stripe from "stripe";
import { usableReward } from "./reward";
import { siteUrl } from "./email";
import { runFollowUp, runReport } from "./jobs";
import { LOCALE_META, messages } from "@/i18n";
import { sendPurchase, type AdsContext } from "./meta";
import { priceArmOf, serializeAb, type Ab } from "./ab";
import { formatMoney, portraitPriceOf, priceOf, reportLaunchOf } from "./pricing";
import { runPortrait } from "./portrait/jobs";
import { claimPortrait } from "./portrait/store";
import { paymentOf } from "./payment-kind";
import { claimFollowUp, claimReport, getRecord, type Payment } from "./store";
import { grantReportJoker, moveJokers, walletOf } from "./joker/store";
import { JOKERS_PER_PACK } from "./joker/types";
import { sendTrybeOrder } from "./trybe-orders";
import { alertReferralSale } from "./referral";

export { paymentOf };

let stripe: Stripe | null = null;
export function payments() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  return (stripe ??= new Stripe(process.env.STRIPE_SECRET_KEY));
}

type Purchase =
  | { chatId: string; type: "report" }
  | { chatId: string; type: "followup"; followUpId: string }
  | { portraitId: string; type: "portrait" }
  /** A pack of Jokers, bought from a report (they go to that report's buyer) */
  | { chatId: string; type: "jokers" };

/** Stripe Checkout's own page language, from the site language */
const STRIPE_LOCALE = { fr: "fr", en: "en", es: "es", it: "it", pt: "pt-BR", de: "de", tr: "tr" } as const;

// Stripe caps each metadata value at 500 characters: one JSON value with an in-app browser's long
// user agent and an fbclid-based fbc went over it and the checkout failed. One key per field instead.
const ADS_KEYS = { fbp: "ads_fbp", fbc: "ads_fbc", ip: "ads_ip", ua: "ads_ua" } as const;

function adsMetadata(ads: AdsContext | null): Record<string, string> {
  if (!ads) return { ads: "" };
  return Object.fromEntries(
    (Object.keys(ADS_KEYS) as (keyof AdsContext)[]).filter((k) => ads[k]).map((k) => [ADS_KEYS[k], ads[k]!.slice(0, 500)]),
  );
}

/** null when the buyer refused ad cookies; sessions created before the split carry one JSON "ads" value */
function adsFromMetadata(meta: Record<string, string>): AdsContext | null {
  if (meta.ads) return JSON.parse(meta.ads) as AdsContext;
  const ads = Object.fromEntries((Object.keys(ADS_KEYS) as (keyof AdsContext)[]).filter((k) => meta[ADS_KEYS[k]]).map((k) => [k, meta[ADS_KEYS[k]]]));
  return "ads" in meta || !Object.keys(ads).length ? null : ads;
}

/** Returns the Stripe Checkout URL, or null when payments aren't configured (dev: unlocked for free). */
export async function createCheckout(
  purchase: Purchase,
  email: string | null,
  opts: {
    locale: keyof typeof STRIPE_LOCALE;
    country: string | null;
    ads: AdsContext | null;
    /** Portrait only: this visitor really paid a report by card, so its price is taken off */
    boughtReport?: boolean;
    /** Report only: the review reward (Stripe promotion code id) this device holds, applied without typing */
    reward?: string;
    /** A/B test arm of the chat (report) or of the visitor (portrait deduction): decides the report price */
    ab?: Ab | null;
    /** Trybe's visitor id (lib/trybe.ts): sent with the paid order so the creator who brought them is paid */
    trybeVid?: string | null;
  },
): Promise<string | null> {
  const client = payments();
  if (!client) {
    // Without Stripe (dev) the report is unlocked for free: never counted as a sale
    await startPurchase(purchase, null, { method: "none", amount: 0, currency: "EUR", code: null, discount: 0, sessionId: null, at: new Date().toISOString() });
    return null;
  }
  const price =
    purchase.type === "portrait"
      ? portraitPriceOf(opts.country, !!opts.boughtReport, priceArmOf(opts.ab ?? null))
      : priceOf(purchase.type === "report" ? "report" : purchase.type === "jokers" ? "jokers" : "followUp", opts.country, priceArmOf(opts.ab ?? null));
  const back = purchase.type === "portrait" ? `/${opts.locale}/p/${purchase.portraitId}` : `/${opts.locale}/c/${purchase.chatId}`;
  const names = messages(opts.locale).stripe;
  // The report is at its launch price: Stripe can't strike a price, so its regular one is said under the name
  const launch = purchase.type === "report" ? reportLaunchOf(opts.country, priceArmOf(opts.ab ?? null)) : null;
  const money = (cents: number) => formatMoney(cents, price.currency, LOCALE_META[opts.locale].intl);
  // A usable review reward is applied up front; Stripe forbids it together with the promo code field
  const reward = purchase.type === "report" ? await usableReward(client, opts.reward) : null;
  const session = await client.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: price.currency,
          unit_amount: price.amount,
          product_data: {
            name: purchase.type === "portrait" ? names.portrait : purchase.type === "report" ? names.report : purchase.type === "jokers" ? names.jokers : names.followUp,
            images: [`${siteUrl()}/rayan/avatar.webp`],
            ...(launch && launch.was > launch.amount ? { description: names.launchOffer(money(launch.was)) } : {}),
          },
        },
      },
    ],
    customer_email: email ?? undefined,
    locale: STRIPE_LOCALE[opts.locale],
    // Lets friends, family and creators use 100 % codes created in Stripe
    ...(reward ? { discounts: [{ promotion_code: reward }] } : { allow_promotion_codes: true }),
    // Stripe drops undefined values; ads is empty when the buyer refused ad cookies
    metadata: { ...purchase, locale: opts.locale, country: opts.country ?? "", ...(opts.ab ? { ab: serializeAb(opts.ab) } : {}), ...adsMetadata(opts.ads), ...(opts.trybeVid ? { trybe_vid: opts.trybeVid } : {}) },
    success_url: `${siteUrl()}/api/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}${back}`,
  });
  return session.url;
}

/**
 * Called from the success redirect and from the webhook: whichever comes first starts the generation.
 * Returns the page to send the buyer to ("/c/<chat>" or "/p/<portrait>").
 */
export async function confirmCheckout(sessionId: string): Promise<string | null> {
  const client = payments();
  if (!client) return null;
  const session = await client.checkout.sessions.retrieve(sessionId, { expand: ["discounts.promotion_code"] });
  const meta = session.metadata ?? {};
  if (!meta.chatId && !meta.portraitId) return null;
  // A Joker pack lands back on the Joker, under the report
  const page = meta.portraitId ? `/p/${meta.portraitId}` : `/c/${meta.chatId}${meta.type === "jokers" ? "#joker" : ""}`;
  // A 100 % promo code completes the checkout with "no_payment_required"
  if (session.status === "complete" && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
    const purchase: Purchase = meta.portraitId
      ? { portraitId: meta.portraitId, type: "portrait" }
      : meta.type === "followup"
        ? { chatId: meta.chatId, type: "followup", followUpId: meta.followUpId! }
        : meta.type === "jokers"
          ? { chatId: meta.chatId, type: "jokers" }
          : { chatId: meta.chatId, type: "report" };
    const claimed = await startPurchase(purchase, session.id, paymentOf(session));
    // Only the first of the return page and the webhook gets here; 100 % codes aren't sales
    // A real card payment from a visitor Trybe knows: the creator who brought them gets their share
    if (claimed && meta.trybe_vid && session.payment_status === "paid" && session.amount_total) {
      const vid = meta.trybe_vid;
      after(() => sendTrybeOrder({ orderId: session.id, vid, value: session.amount_total! / 100, currency: session.currency ?? "eur", at: new Date(session.created * 1000) }));
    }
    // Bought through a customer's referral link: the founder is told at once, to send her free report
    if (claimed && session.payment_status === "paid" && session.amount_total) {
      const what = meta.type === "portrait" ? "Portrait" : meta.type === "followup" ? "Approfondissement" : meta.type === "jokers" ? "Pack de Jokers" : "Rapport";
      const sale = { table: meta.portraitId ? ("portraits" as const) : ("chats" as const), id: meta.portraitId ?? meta.chatId, checkoutId: session.id, what, paid: `${(session.amount_total / 100).toFixed(2)} ${(session.currency ?? "eur").toUpperCase()}`, buyer: session.customer_details?.email ?? null };
      after(() => alertReferralSale(client, sale).catch((e) => console.error("referral alert", session.id, e)));
    }
    const ads = adsFromMetadata(meta);
    if (claimed && !ads) console.log("meta capi purchase skipped (ad cookies refused)", session.id);
    if (claimed && ads && session.amount_total) {
      after(() =>
        sendPurchase({
          eventId: session.id,
          value: session.amount_total! / 100,
          currency: session.currency ?? "eur",
          email: session.customer_details?.email ?? null,
          country: meta.country || null,
          url: `${siteUrl()}/${meta.locale || "en"}${page}`,
          ads,
        }),
      );
    }
  }
  return page;
}

/** Starts the generation once; true for the call that claimed it */
export async function startPurchase(
  purchase: Purchase,
  stripeSessionId: string | null,
  /** Left out when re-running a report that failed: its payment is already recorded */
  payment?: Payment,
): Promise<boolean> {
  if (purchase.type === "portrait") {
    if (!(await claimPortrait(purchase.portraitId, stripeSessionId, payment))) return false;
    after(() => runPortrait(purchase.portraitId));
  } else if (purchase.type === "report") {
    if (!(await claimReport(purchase.chatId, stripeSessionId, payment))) return false;
    // Its free Joker (once per report, whatever happens next)
    await grantReportJoker(purchase.chatId).catch((e) => console.error("report joker", purchase.chatId, e));
    after(() => runReport(purchase.chatId));
  } else if (purchase.type === "jokers") {
    const record = await getRecord(purchase.chatId);
    if (!record) return false;
    return moveJokers(walletOf(record), JOKERS_PER_PACK, "pack", `pack:${stripeSessionId ?? crypto.randomUUID()}`, payment);
  } else {
    if (!(await claimFollowUp(purchase.followUpId, stripeSessionId, payment))) return false;
    after(() => runFollowUp(purchase.followUpId));
  }
  return true;
}
