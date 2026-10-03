"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/client";
import { PIXEL_ID } from "@/lib/pixel";

// Ad cookies need consent (EU): the Meta pixel only loads after "Accept", and the choice is kept
// 13 months (CNIL maximum). Refusing is as easy as accepting. The server reads the same cookie
// before sending the purchase to Meta (lib/meta.ts).

const COOKIE = "rk_consent";
const THIRTEEN_MONTHS = 60 * 60 * 24 * 395;

type Consent = "yes" | "no" | null;

function readConsent(): Consent {
  const v = document.cookie.match(/(?:^|; )rk_consent=(yes|no)/)?.[1];
  return (v as "yes" | "no" | undefined) ?? null;
}

// The cookie is the source of truth; the banner re-reads it when the choice is made
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function choose(value: "yes" | "no") {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE}=${value}; Max-Age=${THIRTEEN_MONTHS}; Path=/; SameSite=Lax${secure}`;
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

export function MetaPixel() {
  const { t } = useI18n();
  const pathname = usePathname();
  // undefined on the server: nothing shows until the browser has read the cookie
  const consent = useSyncExternalStore<Consent | undefined>(subscribe, readConsent, () => undefined);

  // One PageView per page, client-side navigations included
  useEffect(() => {
    if (consent !== "yes" || !PIXEL_ID) return;
    loadPixel(PIXEL_ID);
    window.fbq!("track", "PageView");
  }, [consent, pathname]);

  if (!PIXEL_ID || consent !== null) return null;
  return (
    <div role="dialog" aria-label={t.consent.title} className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md rounded-2xl border border-line bg-card p-4 shadow-xl sm:inset-x-auto sm:right-4 sm:bottom-4">
      <p className="text-sm leading-relaxed text-ink">{t.consent.text}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => choose("no")} className="flex-1 rounded-xl border border-ink px-4 py-2.5 text-sm font-semibold">
          {t.consent.refuse}
        </button>
        <button type="button" onClick={() => choose("yes")} className="flex-1 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white">
          {t.consent.accept}
        </button>
      </div>
    </div>
  );
}
