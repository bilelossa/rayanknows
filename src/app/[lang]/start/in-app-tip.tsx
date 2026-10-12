"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { landingQuery } from "@/app/components/landing-params";
import { withTrybeVid } from "@/app/components/trybe-pixel";
import { useI18n } from "@/i18n/client";
import { Rich } from "@/i18n/rich";

// Visitors from the ads land in Instagram's or Facebook's own browser. Exporting a chat means leaving
// that app, and the page is often gone when they come back: a tip (never a wall) to reopen it in the
// real browser, with the ad's utm kept. Android can jump to Chrome; iOS 17+ understands x-safari-https,
// otherwise a copy button and the "⋯ → Open in browser" hint.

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

function wasDismissed() {
  try {
    return sessionStorage.getItem(DISMISSED) === "1";
  } catch {
    return false;
  }
}

const DISMISSED = "rk_inapp_dismissed";

/** Opens a URL in the phone's real browser from an in-app one: Chrome by intent on Android, Safari on iOS 17+ */
export function browserLink(url: string, os: "ios" | "android") {
  const bare = url.replace(/^https?:\/\//, "");
  return os === "android" ? `intent://${bare}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end` : `x-safari-https://${bare}`;
}

export function InAppTip({ inApp }: { inApp: InApp | null }) {
  const { t, path } = useI18n();
  const c = t.wizard.inApp;
  const dismissedBefore = useSyncExternalStore(noSubscribe, wasDismissed, () => false);
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  const [stuck, setStuck] = useState(false);

  if (!inApp || hidden || dismissedBefore) return null;

  const query = landingQuery();
  const url = withTrybeVid(`${location.origin}${path("/start")}${query ? `?${query}` : ""}`);
  const open = inApp.os === "other" ? null : browserLink(url, inApp.os);
  const browser = inApp.os === "android" ? "Chrome" : "Safari";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older in-app webviews: the selection trick
      const field = document.createElement("textarea");
      field.value = url;
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(true);
  }

  function dismiss() {
    try {
      sessionStorage.setItem(DISMISSED, "1");
    } catch {}
    setHidden(true);
  }

  return (
    <div className="flow-pop mt-5 rounded-[22px] border border-accent/30 bg-[#fff3ec] p-4">
      <p className="font-semibold">🧭 {c.title(browser)}</p>
      <p className="mt-1 text-[15px] leading-snug text-ink/75">{c.text(inApp.app === "instagram" ? "Instagram" : "Facebook")}</p>
      <div className="mt-3 flex flex-col gap-2">
        {open && (
          <button
            type="button"
            onClick={() => {
              setStuck(true);
              window.location.href = open;
            }}
            className="block w-full rounded-2xl bg-ink px-4 py-3 text-center font-semibold text-white"
          >
            {c.open(browser)}
          </button>
        )}
        {stuck && (
          <p className="rounded-2xl border-2 border-accent bg-white px-4 py-3 text-[15px] leading-snug">
            <Rich text={c.stuck(inApp.app === "instagram" ? "Instagram" : "Facebook").replace(/:[^:]*$/, ".")} />
          </p>
        )}
        <button type="button" onClick={copy} className="rounded-2xl border border-ink/15 bg-white px-4 py-3 font-semibold">
          {copied ? c.copied : c.copy}
        </button>
      </div>
      {inApp.os !== "android" && !stuck && (
        <p className="mt-3 text-sm text-ink/70">
          <Rich text={c.menuHint} />
        </p>
      )}
      <button type="button" onClick={dismiss} className="mt-2 text-sm text-muted underline">
        {c.dismiss}
      </button>
    </div>
  );
}

/**
 * "Open in Safari/Chrome" for a page that must stay signed in (the paywall): the button shows the two
 * taps to do by hand at once (Instagram on iPhone swallows the browser's scheme without a sign), plus a
 * copy button, and tries the scheme anyway. The address bar is set to the visitor's own magic link (like in their
 * emails), so the app's "⋯ → open in browser" opens their page signed in, not an empty one.
 */
export function OpenInBrowser({ url: link, inApp, label, hint }: { url: string; inApp: InApp; label: string; hint: string }) {
  const { t } = useI18n();
  const c = t.wizard.inApp;
  const [stuck, setStuck] = useState(false);
  const [copied, setCopied] = useState(false);
  // Same Trybe visitor in the browser it reopens in, so a creator's click still counts
  const url = useMemo(() => withTrybeVid(link), [link]);

  useEffect(() => {
    try {
      const target = new URL(url);
      if (target.origin === location.origin) history.replaceState(history.state, "", `${target.pathname}${target.search}`);
    } catch {}
  }, [url]);

  function open() {
    // The guide shows at once: Instagram on iPhone swallows the scheme without a sign
    setStuck(true);
    if (inApp.os !== "other") window.location.href = browserLink(url, inApp.os);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const field = document.createElement("textarea");
      field.value = url;
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(true);
  }

  return (
    <div className="relative mt-5 border-t border-white/10 pt-5 text-center">
      <button type="button" onClick={open} className="block w-full rounded-2xl border border-white/25 px-4 py-3.5 font-semibold text-white">
        {label}
      </button>
      {stuck ? (
        <div className="mt-3 rounded-2xl bg-white/10 p-4 text-left">
          <p className="text-sm leading-snug text-white">
            <Rich text={c.stuck(inApp.app === "instagram" ? "Instagram" : "Facebook")} />
          </p>
          <button type="button" onClick={copy} className="mt-3 w-full rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-ink">
            {copied ? c.copied : c.copy}
          </button>
        </div>
      ) : (
        <p className="mt-2 text-xs leading-snug text-white/50">{hint}</p>
      )}
    </div>
  );
}
