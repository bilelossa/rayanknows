"use client";

import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { Joker } from "./joker";
import { browserLink, useInApp } from "../../start/in-app-tip";
import { httpCode, logIssue } from "@/lib/client-issues";
import type { ChatLook } from "@/app/components/motion";
import { PortraitUpsell } from "@/app/components/portrait-upsell";
import { ReportView } from "@/app/components/report-view";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import type { FollowUpTopic } from "@/lib/ai/pipeline";
import type { ReportLang } from "@/lib/chat/types";
import { track } from "@/lib/pixel";
import { FollowUps } from "./follow-up";
import { ReviewForm } from "./review-form";
import { WritingScreen } from "./writing-screen";

export type FollowUpView = { id: string; request: string; report: string | null; status: string };
export type LiveState = {
  preview: string | null;
  report: string | null;
  reportStatus: "none" | "writing" | "done" | "error";
  suggestions: FollowUpTopic[] | null;
  followUps: FollowUpView[];
};

type Props = {
  id: string;
  participants: Record<string, string>;
  totalMessages: number;
  perPerson: { alias: string; messages: number }[];
  firstDate: string;
  me: string | null;
  lang: ReportLang;
  shareUrl: string;
  /** The report at its launch price and the regular price it replaces, in the visitor's currency */
  reportPrice: { now: string; was: string | null; shown: boolean };
  /** The Joker under the report (null before paying) */
  jokers: Omit<ComponentProps<typeof Joker>, "id"> | null;
  /** Magic link to reopen this chat in the real browser (null once paid) */
  browserUrl: string | null;
  /** The customer already left a review for this chat */
  reviewed: boolean;
  /** Quoted messages are drawn like the app the chat came from */
  look: ChatLook;
  /** The portrait as this visitor would pay it (this report's price taken off when paid by card) */
  portraitPrice: { portrait: string; full: string | null; report: string };
  initial: LiveState;
};

export function ChatView({ id, participants, totalMessages, perPerson, firstDate, me, lang, shareUrl, browserUrl, reportPrice, jokers, reviewed, look, portraitPrice, initial }: Props) {
  const inApp = useInApp();
  const { t, num, path } = useI18n();
  const [state, setState] = useState<LiveState>(initial);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ first: string | null } | null>(null);
  const askedPreview = useRef(false);

  const writing = state.reportStatus === "writing" || state.followUps.some((f) => f.status === "writing");

  // Generation runs on the server; follow it while something is being written
  useEffect(() => {
    if (!writing) return;
    const t = setInterval(async () => {
      const res = await fetch(`/api/chats/${id}/status`, { cache: "no-store" });
      if (res.ok) setState(await res.json());
    }, 1500);
    return () => clearInterval(t);
  }, [id, writing]);

  // Normally the preview is ready when we land here (generated during the story)
  useEffect(() => {
    if (state.preview || askedPreview.current) return;
    askedPreview.current = true;
    fetch(`/api/chats/${id}/preview`, { method: "POST" })
      .then(async (res) => {
        const data = await res.json();
        if (res.ok) setState((s) => ({ ...s, preview: data.preview }));
        // Already had their free preview: straight to the report (no AI read was made)
        else if (res.status === 402 && data.error === "previewUsed") setBlocked({ first: data.first ?? null });
        else {
          logIssue("chat.preview", httpCode(res.status, data.error), { chatId: id });
          setError(errorText(t, data.error, "previewFailed"));
        }
      })
      .catch((e: unknown) => {
        logIssue("chat.preview", "connection", { chatId: id, message: String(e) });
        setError(t.errors.connection);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per chat
  }, [id, state.preview]);

  async function unlock() {
    setPaying(true);
    setError(null);
    const res = await fetch(`/api/chats/${id}/checkout`, { method: "POST" }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      logIssue("chat.checkout", res ? httpCode(res.status, data.error) : "connection", { chatId: id });
      setError(errorText(t, data.error, "paymentUnavailable"));
      setPaying(false);
      return;
    }
    if (data.url) {
      track("InitiateCheckout", { content_name: "report" });
      window.location.href = data.url;
    } else setState((s) => ({ ...s, reportStatus: "writing" }));
  }

  if (state.report || state.reportStatus === "writing") {
    return (
      <>
        {state.report ? (
          <ReportView
            markdown={state.report}
            participants={participants}
            uploaderAlias={me}
            lang={lang}
            shareUrl={state.reportStatus === "done" ? shareUrl : undefined}
            pdfUrl={state.reportStatus === "done" ? `/api/chats/${id}/pdf` : undefined}
            look={look}
          />
        ) : (
          <WritingScreen participants={participants} me={me} totalMessages={totalMessages} perPerson={perPerson} firstDate={firstDate} />
        )}
        {state.reportStatus === "error" && <Retry onRetry={unlock} text={t.chat.retryText} button={t.chat.retry} />}
        {state.reportStatus === "done" && jokers && <Joker id={id} {...jokers} />}
        {state.reportStatus === "done" && <FollowUps id={id} participants={participants} me={me} lang={lang} look={look} state={state} setState={setState} />}
        {state.reportStatus === "done" && (
          <PortraitUpsell
            href={`/${lang === "ar" ? "en" : lang}/portrait/start?from=${id}`}
            title={t.portrait.upsellTitle(Object.entries(participants).find(([a]) => a !== me)?.[1] ?? "")}
            text={t.portrait.upsellText}
            cta={t.portrait.upsellCta}
            price={portraitPrice.portrait}
            full={portraitPrice.full}
            note={portraitPrice.full ? t.portrait.accountText(portraitPrice.report) : null}
          />
        )}
        {state.reportStatus === "done" && <ReviewForm id={id} alreadySent={reviewed} />}
      </>
    );
  }

  return (
    <div>
      {!state.preview && !error && !blocked && (
        <div className="flex flex-col items-center py-24">
          <span className="flex gap-1.5" aria-hidden>
            {[0, 1, 2].map((d) => (
              <span key={d} className="flow-dot h-2.5 w-2.5 rounded-full bg-accent" style={{ animationDelay: `${d * 140}ms` }} />
            ))}
          </span>
          <p className="mt-4 text-center text-lg text-muted">{t.story.finishing}</p>
        </div>
      )}
      {state.preview && <ReportView markdown={state.preview} participants={participants} uploaderAlias={me} lang={lang} kicker={t.chat.previewKicker} look={look} />}

      {blocked && (
        <div className="rounded-[26px] border border-line bg-white p-5 text-center">
          <p className="font-serif text-[1.7rem] leading-tight">{t.chat.previewUsedTitle}</p>
          <p className="mt-2 leading-relaxed text-muted">{t.chat.previewUsedText}</p>
          {blocked.first && (
            <a href={path(`/c/${blocked.first}`)} className="mt-3 inline-block text-sm font-semibold underline underline-offset-2">
              {t.chat.previewUsedLink}
            </a>
          )}
        </div>
      )}
      {(state.preview || error || blocked) && (
        <div className="relative mt-4">
          {/* The rest of the report, locked: a few blurred lines fading out */}
          <div aria-hidden className="pointer-events-none -mt-2 select-none space-y-3 px-1 blur-[5px]">
            {[96, 100, 88, 92, 70].map((w, i) => (
              <span key={i} className="block h-3.5 rounded-full bg-ink/15" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="relative -mt-10 overflow-hidden rounded-[30px] bg-ink p-6 pt-8 text-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]">
            <span aria-hidden className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/40 blur-3xl" />
            <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl">🔒</span>
            <p className="relative mt-4 font-serif text-[2rem] leading-tight">{t.chat.paywallTitle}</p>
            <p className="relative mt-2 text-white/70">{t.chat.paywallText(num(totalMessages))}</p>
            {/* What comes with the report: its free Joker */}
            <div className="relative mt-5 flex items-start gap-3 rounded-[18px] border border-white/15 bg-white/[0.07] p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-lg">🃏</span>
              <span>
                <span className="block font-semibold">{t.joker.paywallPerk}</span>
                <span className="block text-sm leading-snug text-white/65">{t.joker.paywallPerkText}</span>
              </span>
            </div>
            {/* The price before Stripe, with the regular one struck through while the launch offer runs */}
            {reportPrice.shown && (
              <div className="relative mt-6 flex items-baseline justify-center gap-3">
                {reportPrice.was && <s className="text-xl text-white/45 decoration-accent/80 decoration-2">{reportPrice.was}</s>}
                <span className="font-serif text-[2.75rem] leading-none">{reportPrice.now}</span>
              </div>
            )}
            {(reportPrice.was || !reportPrice.shown) && (
              <p className={`relative ${reportPrice.shown ? "mt-2" : "mt-5"} flex items-center justify-center gap-2 text-sm font-semibold text-accent`}>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                </span>
                {t.chat.launchOffer}
              </p>
            )}
            <button
              type="button"
              onClick={unlock}
              disabled={paying}
              className="group relative mt-5 flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60"
            >
              {(paying ? t.common.openingPayment : t.chat.unlock).replace(/\s*→$/, "")}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform duration-300 group-hover:translate-x-1">→</span>
            </button>
            <p className="relative mt-3 text-center text-sm text-white/50">{t.chat.paymentMethods}</p>
            {inApp && browserUrl && inApp.os !== "other" && (
              <div className="relative mt-5 border-t border-white/10 pt-5 text-center">
                <a
                  href={browserLink(browserUrl, inApp.os)}
                  className="block rounded-2xl border border-white/25 px-4 py-3.5 font-semibold text-white"
                >
                  {t.chat.payInBrowser(inApp.os === "ios" ? "Apple Pay" : "Google Pay", inApp.os === "ios" ? "Safari" : "Chrome")}
                </a>
                <p className="mt-2 text-xs leading-snug text-white/50">{t.chat.payInBrowserHint}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {error && <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
    </div>
  );
}

function Retry({ onRetry, text, button }: { onRetry: () => void; text: string; button: string }) {
  return (
    <div className="mt-8 rounded-2xl bg-red-50 p-5 text-red-800">
      <p>{text}</p>
      <button type="button" onClick={onRetry} className="mt-3 rounded-xl bg-red-800 px-4 py-2 text-white">
        {button}
      </button>
    </div>
  );
}
