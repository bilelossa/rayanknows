import "server-only";
import { createHash } from "node:crypto";

// Meta Conversions API: the purchase is sent from the server (ad blockers and Safari can't drop it),
// except for buyers who refused ad cookies on the site. Nothing about the chat itself is ever sent.
// Env: NEXT_PUBLIC_META_PIXEL_ID (also used by the browser pixel), META_CAPI_TOKEN
// (Events Manager → the pixel → Settings → Conversions API → Generate access token),
// optional META_TEST_EVENT_CODE to see events live in Events Manager → Test events.

const GRAPH = "https://graph.facebook.com/v24.0";

/** Cookie the consent banner sets: "yes" or "no" */
export const CONSENT_COOKIE = "rk_consent";

/** What the browser told us at checkout time, kept in the Stripe session metadata */
export type AdsContext = { fbp?: string; fbc?: string; ip?: string; ua?: string };

const sha256 = (v: string) => createHash("sha256").update(v.trim().toLowerCase()).digest("hex");

export async function sendPurchase(p: {
  eventId: string;
  value: number;
  currency: string;
  email: string | null;
  country: string | null;
  url: string;
  ads: AdsContext;
}) {
  const pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const token = process.env.META_CAPI_TOKEN;
  if (!pixel || !token) return console.error("meta capi purchase not sent: pixel id or token missing", p.eventId);
  const event = {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    // Stripe's session id: Meta drops a duplicate if the same purchase is ever sent twice
    event_id: p.eventId,
    action_source: "website",
    event_source_url: p.url,
    user_data: {
      em: p.email ? [sha256(p.email)] : undefined,
      country: p.country ? [sha256(p.country)] : undefined,
      fbp: p.ads.fbp,
      fbc: p.ads.fbc,
      client_ip_address: p.ads.ip,
      client_user_agent: p.ads.ua,
    },
    custom_data: { value: p.value, currency: p.currency.toUpperCase() },
  };
  const res = await fetch(`${GRAPH}/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ data: [event], test_event_code: process.env.META_TEST_EVENT_CODE || undefined }),
  }).catch((e: unknown) => e);
  if (!(res instanceof Response) || !res.ok) {
    console.error("meta capi purchase failed", p.eventId, res instanceof Response ? await res.text() : res);
  } else console.log("meta capi purchase sent", p.eventId, p.value, p.currency, { fbp: !!p.ads.fbp, fbc: !!p.ads.fbc });
}
