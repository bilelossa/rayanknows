import "server-only";
import { after } from "next/server";
import Stripe from "stripe";
import { siteUrl } from "./email";
import { runFollowUp, runReport } from "./jobs";
import { messages } from "@/i18n";
import { priceOf, type Currency } from "./pricing";
import { claimFollowUp, claimReport } from "./store";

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
  opts: { currency: Currency; locale: keyof typeof STRIPE_LOCALE },
): Promise<string | null> {
  const client = payments();
  if (!client) {
    await startPurchase(purchase, null);
    return null;
  }
  const price = priceOf(purchase.type === "report" ? "report" : "followUp", opts.currency);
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
    metadata: { ...purchase },
    success_url: `${siteUrl()}/api/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${siteUrl()}/${opts.locale}/c/${purchase.chatId}`,
  });
  return session.url;
}

/** Called from the success redirect and from the webhook: whichever comes first starts the generation. */
export async function confirmCheckout(sessionId: string): Promise<string | null> {
  const client = payments();
  if (!client) return null;
  const session = await client.checkout.sessions.retrieve(sessionId);
  const meta = session.metadata ?? {};
  if (!meta.chatId) return null;
  // A 100 % promo code completes the checkout with "no_payment_required"
  if (session.status === "complete" && (session.payment_status === "paid" || session.payment_status === "no_payment_required")) {
    const purchase: Purchase =
      meta.type === "followup" ? { chatId: meta.chatId, type: "followup", followUpId: meta.followUpId! } : { chatId: meta.chatId, type: "report" };
    await startPurchase(purchase, session.id);
  }
  return meta.chatId;
}

export async function startPurchase(purchase: Purchase, stripeSessionId: string | null) {
  if (purchase.type === "report") {
    if (await claimReport(purchase.chatId, stripeSessionId)) after(() => runReport(purchase.chatId));
  } else if (await claimFollowUp(purchase.followUpId, stripeSessionId)) {
    after(() => runFollowUp(purchase.followUpId));
  }
}
