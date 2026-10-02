"use client";

import { useEffect, useRef, useState } from "react";
import { ReportView } from "@/app/components/report-view";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import type { FollowUpTopic } from "@/lib/ai/pipeline";
import type { ReportLang } from "@/lib/chat/types";
import { priceLabel, priceOf, type Currency } from "@/lib/pricing";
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
  /** Euro zone pays in €, everyone else in $ */
  currency: Currency;
  shareUrl: string;
  /** The customer already left a review for this chat */
  reviewed: boolean;
  initial: LiveState;
};

export function ChatView({ id, participants, totalMessages, perPerson, firstDate, me, lang, currency, shareUrl, reviewed, initial }: Props) {
  const { t, intl, num } = useI18n();
  const [state, setState] = useState<LiveState>(initial);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
        else setError(errorText(t, data.error, "previewFailed"));
      })
      .catch(() => setError(t.errors.connection));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per chat
  }, [id, state.preview]);

  async function unlock() {
    setPaying(true);
    setError(null);
    const res = await fetch(`/api/chats/${id}/checkout`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(errorText(t, data.error, "paymentUnavailable"));
      setPaying(false);
      return;
    }
    if (data.url) window.location.href = data.url;
    else setState((s) => ({ ...s, reportStatus: "writing" }));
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
          />
        ) : (
          <WritingScreen participants={participants} me={me} totalMessages={totalMessages} perPerson={perPerson} firstDate={firstDate} />
        )}
        {state.reportStatus === "error" && <Retry onRetry={unlock} text={t.chat.retryText} button={t.chat.retry} />}
        {state.reportStatus === "done" && <FollowUps id={id} participants={participants} me={me} lang={lang} currency={currency} state={state} setState={setState} />}
        {state.reportStatus === "done" && <ReviewForm id={id} alreadySent={reviewed} />}
      </>
    );
  }

  return (
    <div>
      {!state.preview && !error && <p className="py-24 text-center text-lg text-muted">{t.story.finishing}</p>}
      {state.preview && <ReportView markdown={state.preview} participants={participants} uploaderAlias={me} lang={lang} kicker={t.chat.previewKicker} />}

      {(state.preview || error) && (
        <div className="mt-10 rounded-3xl bg-ink p-6 text-white">
          <p className="font-serif text-3xl leading-tight">{t.chat.paywallTitle}</p>
          <p className="mt-2 text-white/70">{t.chat.paywallText(num(totalMessages))}</p>
          <button
            type="button"
            onClick={unlock}
            disabled={paying}
            className="mt-5 w-full rounded-2xl bg-white px-6 py-4 text-lg font-medium text-ink disabled:opacity-60"
          >
            {paying ? t.common.openingPayment : t.chat.unlock(priceLabel(priceOf("report", currency), intl))}
          </button>
          <p className="mt-3 text-center text-sm text-white/50">{t.chat.paymentMethods}</p>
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
