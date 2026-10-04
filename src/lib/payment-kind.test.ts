import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { paymentOf } from "./payment-kind";

const session = (over: Partial<Stripe.Checkout.Session>) =>
  ({ id: "cs_live_x", livemode: true, amount_total: 1299, currency: "eur", payment_status: "paid", created: 1_790_000_000, total_details: { amount_discount: 0 }, discounts: [], ...over }) as unknown as Stripe.Checkout.Session;

describe("paymentOf", () => {
  it("a live card payment is a sale, with what was really paid", () => {
    expect(paymentOf(session({ amount_total: 1390, currency: "chf" }))).toMatchObject({ method: "card", amount: 13.9, currency: "CHF", code: null });
  });
  it("a 100 % code is not a sale, and keeps the code", () => {
    const p = paymentOf(
      session({ amount_total: 0, payment_status: "no_payment_required", total_details: { amount_discount: 1299 } as never, discounts: [{ promotion_code: { code: "AMIS100" } } as never] }),
    );
    expect(p).toMatchObject({ method: "promo", amount: 0, code: "AMIS100", discount: 12.99 });
  });
  it("a partial code is still a sale", () => {
    const p = paymentOf(session({ amount_total: 650, total_details: { amount_discount: 649 } as never, discounts: [{ promotion_code: { code: "MOITIE" } } as never] }));
    expect(p).toMatchObject({ method: "card", amount: 6.5, code: "MOITIE", discount: 6.49 });
  });
  it("a test-mode checkout is never a sale", () => {
    expect(paymentOf(session({ id: "cs_test_x", livemode: false })).method).toBe("test");
  });
});
