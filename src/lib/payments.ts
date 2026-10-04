import "server-only";
import { after } from "next/server";
import Stripe from "stripe";
import { siteUrl } from "./email";
import { runFollowUp, runReport } from "./jobs";
import { messages } from "@/i18n";
import { sendPurchase, type AdsContext } from "./meta";
import { priceOf } from "./pricing";
import { paymentOf } from "./payment-kind";
import { claimFollowUp, claimReport, type Payment } from "./store";

export { paymentOf };

let stripe: Stripe | null = null;
export function payments() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  return (stripe ??= new Stripe(process.env.STRIPE_SECRET_KEY));
}

type Purchase = { chatId: string; type: "report" } | { chatId: string; type: "followup"; followUpId: string };

/** Stripe Checkout's own page language, from the site language */
const STRIPE_LOCALE = { fr: "fr", en: "en", es: "es", it: "it", pt: "pt-BR", de: "de" } as const;

/** Returns the Stripe Checkout URL, or null when payments aren't configured (dev: unlocked for free). */
export async function createCheckout(
  purchase: Purchase,
  email: string | null,
  opts: { locale: keyof typeof STRIPE_LOCALE; country: string | null; ads: AdsContext | null },
): Promise<string | null> {
  const client = payments();
  if (!client) {
    // Without Stripe (dev) the report is unlocked for free: never counted as a sale
    await startPurchase(purchase, null, { method: "none", amount: 0, currency: "EUR", code: null, discount: 0, sessionId: null, at: new Date().toISOString() });
    return null;
  }
  const price = priceOf(purchase.type === "report" ? "report" : "followUp", opts.country);
  const names = messages(opts.locale).stripe;
  const session = await client.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: price.currency,
          unit_amount: price.amount,
          product_data: { name: purchase.type === "report" ? names.report : names.followUp, images: [`${siteUrl()}/rayan/avatar.webp`] },
        },
      },
    ],
    customer_email: email ?? undefined,
    locale: STRIPE_LOCALE[opts.locale],
    // Lets friends, family and creators use 100 % codes created in Stripe
    allow_promotion_codes: true,
    // Stripe drops undefined values; ads is empty when the buyer refused ad cookies
    metadata: { ...purchase, locale: opts.locale, country: opts.country ?? "", ads: opts.ads ? JSON.stringify(opts.ads) : "" },
    success_url: `${siteUrl()}/api/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}/${opts.locale}/c/${purchase.chatId}`,
  });
  return session.url;
}

/** Called from the success redirect and from the webhook: whichever comes first starts the generation. */
export async function confirmCheckout(sessionId: string): Promise<string | null> {
  const client = payments();
  if (!client) return null;
  const session = await client.checkout.sessions.retrieve(sessionId, { expand: ["discounts.promotion_code"] });
  const meta = session.metadata ?? {};
  if (!meta.chatId) return null;
  // A 100 % promo code completes the checkout with "no_payment_required"
  if (session.status === "complete" && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
    const purchase: Purchase =
      meta.type === "followup" ? { chatId: meta.chatId, type: "followup", followUpId: meta.followUpId! } : { chatId: meta.chatId, type: "report" };
    const claimed = await startPurchase(purchase, session.id, paymentOf(session));
    // Only the first of the return page and the webhook gets here; 100 % codes aren't sales
    if (claimed && meta.ads && session.amount_total) {
      const ads = JSON.parse(meta.ads) as AdsContext;
      after(() =>
        sendPurchase({
          eventId: session.id,
          value: session.amount_total! / 100,
          currency: session.currency ?? "eur",
          email: session.customer_details?.email ?? null,
          country: meta.country || null,
          url: `${siteUrl()}/${meta.locale || "en"}/c/${meta.chatId}`,
          ads,
        }),
      );
    }
  }
  return meta.chatId;
}

/** Starts the generation once; true for the call that claimed it */
export async function startPurchase(
  purchase: Purchase,
  stripeSessionId: string | null,
  /** Left out when re-running a report that failed: its payment is already recorded */
  payment?: Payment,
): Promise<boolean> {
  if (purchase.type === "report") {
    if (!(await claimReport(purchase.chatId, stripeSessionId, payment))) return false;
    after(() => runReport(purchase.chatId));
  } else {
    if (!(await claimFollowUp(purchase.followUpId, stripeSessionId, payment))) return false;
    after(() => runFollowUp(purchase.followUpId));
  }
  return true;
}
