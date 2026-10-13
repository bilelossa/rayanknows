"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { landingQuery } from "@/app/components/landing-params";
import { withTrybeVid } from "@/app/components/trybe-pixel";
import { useI18n } from "@/i18n/client";
import { Rich } from "@/i18n/rich";

// Visitors from Instagram or Facebook land in the app's own browser. Exporting a chat means leaving the app
// and the page can be gone when they come back, so a discreet tip (founder's choice, Oct 2026: the big card
// with buttons got in the way) suggests their usual browser via the app's own "⋯ → Open in browser".

export type InApp = { app: "instagram" | "facebook"; os: "ios" | "android" | "other" };

export function detectInApp(ua: string): InApp | null {
  const app = /Instagram/i.test(ua) ? "instagram" : /FBAN|FBAV|FB_IAB/i.test(ua) ? "facebook" : null;
  if (!app) return null;
  return { app, os: /iPhone|iPad|iPod/i.test(ua) ? "ios" : /Android/i.test(ua) ? "android" : "other" };
}

const noSubscribe = () => () => {};

/** Read after hydration only (the server renders the page without the tip) */
export function useInApp() {
  const ua = useSyncExternalStore(noSubscribe, () => navigator.userAgent, () => "");
  return useMemo(() => detectInApp(ua), [ua]);
}

/**
 * One short line under the upload. The address bar gets the ad's utm and the Trybe visitor id, so the
 * app's "Open in browser" (which opens the current address) keeps where the visitor came from.
 */
export function InAppTip({ inApp }: { inApp: InApp | null }) {
  const { t } = useI18n();
  useEffect(() => {
    if (!inApp) return;
    try {
      const query = landingQuery();
      const target = new URL(withTrybeVid(`${location.pathname}${query ? `?${query}` : location.search}`), location.origin);
      history.replaceState(history.state, "", `${target.pathname}${target.search}`);
    } catch {}
  }, [inApp]);
  if (!inApp) return null;
  return (
    <p className="mt-4 text-center text-[13px] leading-snug text-muted">
      <Rich text={t.wizard.inAppTip} />
    </p>
  );
}
