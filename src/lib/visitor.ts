import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, siteLocale } from "@/i18n";
import { CONSENT_COOKIE, type AdsContext } from "./meta";
import { REWARD_COOKIE } from "./reward";
import { TRYBE_VID_COOKIE, isTrybeVid } from "./trybe";

/** Where the visitor pays from (Vercel geolocation), the site language they use and, unless they refused ad cookies, what Meta needs to attribute the sale */
export async function visitor() {
  const h = await headers();
  const c = await cookies();
  const country = h.get("x-vercel-ip-country");
  const ads: AdsContext | null =
    c.get(CONSENT_COOKIE)?.value !== "no"
      ? {
          fbp: c.get("_fbp")?.value,
          fbc: c.get("_fbc")?.value,
          ip: h.get("x-forwarded-for")?.split(",")[0].trim(),
          ua: h.get("user-agent")?.slice(0, 500) ?? undefined,
        }
      : null;
  // The review reward (-50 % on the next report) this device holds, if any
  // Trybe's visitor id: a sale through a creator's link earns them their commission
  const vid = ads ? c.get(TRYBE_VID_COOKIE)?.value : undefined;
  return { country, locale: siteLocale(c.get(LOCALE_COOKIE)?.value), ads, reward: c.get(REWARD_COOKIE)?.value, trybeVid: isTrybeVid(vid) ? vid : null };
}
