import type Stripe from "stripe";
import type { Payment } from "./store";

/** How a completed Checkout was really paid: a live card payment, a 100 % code, or a test-mode checkout */
export function paymentOf(session: Stripe.Checkout.Session): Payment {
  const amount = (session.amount_total ?? 0) / 100;
  const promo = session.discounts?.map((d) => d.promotion_code).find(Boolean);
  const code = promo && typeof promo === "object" ? promo.code : null;
  return {
    method: !session.livemode ? "test" : amount > 0 && session.payment_status === "paid" ? "card" : "promo",
    amount,
    currency: (session.currency ?? "eur").toUpperCase(),
    code,
    discount: (session.total_details?.amount_discount ?? 0) / 100,
    sessionId: session.id,
    at: new Date((session.created ?? Date.now() / 1000) * 1000).toISOString(),
  };
}
