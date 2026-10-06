import "server-only";
import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import type Stripe from "stripe";
import { payments } from "./payments";

// Review reward: leaving a review on a paid report gives -50 % on the next report. One Stripe promotion
// code per chat, single use, valid 30 days. The code is derived from the chat id (no table needed: Stripe
// is the record), shown to the customer and also kept in a cookie so their next report checkout applies it
// without typing anything.

const COUPON_ID = "AVIS50";
export const REWARD_DAYS = 30;
export const REWARD_PERCENT = 50;
/** Holds the Stripe promotion code id on the device that left the review */
export const REWARD_COOKIE = "rk_reward";

/** Short, readable, unguessable: AVIS-K7M2QX (no 0/O/1/I) */
export function rewardCode(chatId: string) {
  const secret = process.env.REWARD_SECRET ?? process.env.SUPABASE_SECRET_KEY ?? "rayan";
  const digest = createHmac("sha256", secret).update(`avis:${chatId}`).digest();
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `AVIS-${[...digest.subarray(0, 6)].map((b) => alphabet[b % alphabet.length]).join("")}`;
}

async function ensureCoupon(client: Stripe) {
  try {
    return await client.coupons.retrieve(COUPON_ID);
  } catch {
    return client.coupons.create({ id: COUPON_ID, percent_off: REWARD_PERCENT, duration: "once", name: `Ton avis : -${REWARD_PERCENT} %` });
  }
}

export type Reward = { code: string; expiresAt: string; used: boolean };

/** The chat's reward code, created in Stripe the first time. Null without Stripe (dev). */
export async function rewardFor(chatId: string): Promise<(Reward & { promotionCodeId: string }) | null> {
  const client = payments();
  if (!client) return null;
  const code = rewardCode(chatId);
  const existing = (await client.promotionCodes.list({ code, limit: 1 })).data[0];
  const promo =
    existing ??
    (await ensureCoupon(client).then(() =>
      client.promotionCodes.create({
        promotion: { type: "coupon", coupon: COUPON_ID },
        code,
        max_redemptions: 1,
        expires_at: Math.floor(Date.now() / 1000) + REWARD_DAYS * 86400,
        metadata: { chatId, campaign: "avis50" },
      }),
    ));
  return {
    code,
    promotionCodeId: promo.id,
    expiresAt: new Date((promo.expires_at ?? 0) * 1000).toISOString(),
    used: !promo.active || (promo.max_redemptions != null && promo.times_redeemed >= promo.max_redemptions),
  };
}

/** Remembers the reward on this device for the next report checkout */
export async function keepReward(promotionCodeId: string) {
  (await cookies()).set(REWARD_COOKIE, promotionCodeId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: REWARD_DAYS * 86400,
  });
}

/** The reward to apply to a report checkout, if this device holds one that can still be used */
export async function usableReward(client: Stripe, promotionCodeId: string | undefined) {
  if (!promotionCodeId?.startsWith("promo_")) return null;
  const promo = await client.promotionCodes.retrieve(promotionCodeId).catch(() => null);
  if (!promo?.active) return null;
  if (promo.expires_at && promo.expires_at * 1000 < Date.now()) return null;
  if (promo.max_redemptions != null && promo.times_redeemed >= promo.max_redemptions) return null;
  return promo.id;
}
