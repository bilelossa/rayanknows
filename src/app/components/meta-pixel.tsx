"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/client";
import { PIXEL_ID } from "@/lib/pixel";

// Founder's decision (Oct 2026): no consent banner. The Meta pixel loads for everyone unless the
// visitor refused through the footer link (rk_consent=no, kept 13 months). The server reads the
// same cookie before sending a purchase to Meta (lib/meta.ts, lib/visitor.ts).

const COOKIE = "rk_consent";
const THIRTEEN_MONTHS = 60 * 60 * 24 * 395;

type Consent = "yes" | "no" | null;

function readConsent(): Consent {
  const v = document.cookie.match(/(?:^|; )rk_consent=(yes|no)/)?.[1];
  return (v as "yes" | "no" | undefined) ?? null;
}

// The cookie is the source of truth; components re-read it when the visitor refuses
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function refuse() {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE}=no; Max-Age=${THIRTEEN_MONTHS}; Path=/; SameSite=Lax${secure}`;
  listeners.forEach((l) => l());
}

function loadPixel(id: string) {
  if (window.fbq) return;
  // Meta's standard loader: queues calls until fbevents.js arrives
  const fbq = function (...args: unknown[]) {
    const self = fbq as unknown as { callMethod?: (...a: unknown[]) => void; queue: unknown[] };
    if (self.callMethod) self.callMethod(...args);
    else self.queue.push(args);
  } as unknown as Window["fbq"] & Record<string, unknown>;
  Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: [] });
  window.fbq = fbq;
  (window as unknown as { _fbq: unknown })._fbq = fbq;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  window.fbq!("init", id);
}

/** The visitor's choice on ad cookies; undefined on the server (trackers only start once the browser has read it) */
export function useAdConsent() {
  return useSyncExternalStore<Consent | undefined>(subscribe, readConsent, () => undefined);
}

export function MetaPixel() {
  const pathname = usePathname();
  const consent = useAdConsent();

  // One PageView per page, client-side navigations included
  useEffect(() => {
    if (consent === undefined || consent === "no" || !PIXEL_ID) return;
    loadPixel(PIXEL_ID);
    window.fbq!("track", "PageView");
  }, [consent, pathname]);

  return null;
}

/** Footer link: refusing stops the pixel from the next page on and keeps purchases off Meta */
export function RefuseAdCookies() {
  const { t } = useI18n();
  const consent = useSyncExternalStore<Consent | undefined>(subscribe, readConsent, () => undefined);
  if (!PIXEL_ID || consent === undefined) return null;
  if (consent === "no") return <span>{t.consent.refused}</span>;
  return (
    <button type="button" onClick={() => { refuse(); location.reload(); }} className="underline">
      {t.consent.refuse}
    </button>
  );
}
