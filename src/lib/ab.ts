import type { PriceArm } from "./pricing";

// A/B test on the report (started 2026-10-07), two independent coin flips per visitor:
//  - price: "low" or "high" (~ -15 % / +15 % around the launch price, see pricing.ts)
//  - display: "shown" (price struck through on the paywall) or "hidden" (first seen on Stripe)
// The flips are made once per browser (rk_ab cookie, set by proxy.ts), then written on every chat the
// visitor sends (chats.ab): a chat keeps its arm for good, whatever device it is opened on later, and a
// session that already has a chat reuses that chat's arm for new ones. The arm decides the report price
// on the paywall, on Stripe, under the -50 % review reward, and the portrait's deduction.
// To end the test: set AB_TEST to false and put the winning price in `report` (pricing.ts); chats sent
// during the test keep the price they were offered.

// Paused 2026-10-09 (founder's call, 22 previews / 3 sales, too early to tell): new chats get the regular
// price and no arm; the price is first seen on Stripe again. Since the price cut of 15 Oct 2026 the arms
// are ignored while the test is off: chats sent during it pay the new regular price, lower than both arms.
export const AB_TEST = false;
export const AB_START = "2026-10-07T00:00:00Z";
export const AB_COOKIE = "rk_ab";

export type Ab = { price: Exclude<PriceArm, null>; display: "shown" | "hidden" };

export function parseAb(value: unknown): Ab | null {
  if (typeof value === "string") {
    const [price, display] = value.split(".");
    return (price === "low" || price === "high") && (display === "shown" || display === "hidden") ? { price, display } : null;
  }
  if (value && typeof value === "object") return parseAb(`${(value as Ab).price}.${(value as Ab).display}`);
  return null;
}

export const serializeAb = (ab: Ab) => `${ab.price}.${ab.display}`;

export function randomAb(): Ab {
  const bytes = crypto.getRandomValues(new Uint8Array(2));
  return { price: bytes[0] % 2 ? "high" : "low", display: bytes[1] % 2 ? "hidden" : "shown" };
}

/** What a chat shows: its own arm while the test runs; otherwise (and for chats from before it) the regular price */
export const priceArmOf = (ab: Ab | null): PriceArm => (AB_TEST ? (ab?.price ?? null) : null);
export const showsPrice = (ab: Ab | null) => ab?.display !== "hidden";
