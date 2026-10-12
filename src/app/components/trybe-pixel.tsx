"use client";

import { useEffect } from "react";
import { TRYBE_DOMAIN, TRYBE_PIXEL_CODE, TRYBE_STORE_ID, TRYBE_VID_COOKIE, TRYBE_VID_PARAM, isTrybeVid } from "@/lib/trybe";
import { useAdConsent } from "./meta-pixel";

// Trybe's pixel (lib/trybe.ts), loaded like the Meta one: for everyone unless they refused ad cookies.
// Auto-tracking stays off (it is made for shops): purchases are sent by the server once Stripe confirms them.

export function TrybePixel() {
  const consent = useAdConsent();
  useEffect(() => {
    if (consent === undefined || consent === "no" || document.querySelector("script[data-pixel-code]")) return;
    const script = document.createElement("script");
    script.src = `https://${TRYBE_DOMAIN}/pixel.js`;
    script.async = true;
    script.dataset.pixelCode = TRYBE_PIXEL_CODE;
    script.dataset.storeId = TRYBE_STORE_ID;
    script.dataset.platform = "CUSTOM";
    script.dataset.autoTracking = "false";
    document.head.appendChild(script);
  }, [consent]);
  return null;
}

/** This browser's Trybe visitor id, to carry over when the site reopens in Safari/Chrome */
export function trybeVid() {
  const v = document.cookie.match(new RegExp(`(?:^|; )${TRYBE_VID_COOKIE}=([^;]+)`))?.[1];
  return isTrybeVid(v) ? v : null;
}

/** A link that reopens the site in another browser, carrying this visitor's Trybe id along */
export function withTrybeVid(url: string) {
  const vid = trybeVid();
  if (!vid) return url;
  try {
    const u = new URL(url, location.origin);
    u.searchParams.set(TRYBE_VID_PARAM, vid);
    return u.toString();
  } catch {
    return url;
  }
}
