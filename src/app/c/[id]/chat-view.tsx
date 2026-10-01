"use client";

import { useEffect, useRef, useState } from "react";
import { ReportView } from "@/app/components/report-view";
import type { FollowUpTopic } from "@/lib/ai/pipeline";
import type { ReportLang } from "@/lib/chat/types";
import { PRICES } from "@/lib/pricing";
import { FollowUps } from "./follow-up";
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
  initial: LiveState;
};

export function ChatView({ id, participants, totalMessages, perPerson, firstDate, me, lang, shareUrl, initial }: Props) {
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
        else setError(data.error);
      })
      .catch(() => setError("Connexion perdue."));
  }, [id, state.preview]);

  async function unlock() {
    setPaying(true);
    setError(null);
    const res = await fetch(`/api/chats/${id}/checkout`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Paiement indisponible.");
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
        {state.reportStatus === "error" && <Retry onRetry={unlock} />}
        {state.reportStatus === "done" && <FollowUps id={id} participants={participants} me={me} lang={lang} state={state} setState={setState} />}
      </>
    );
  }

  return (
    <div>
      {!state.preview && !error && <p className="py-24 text-center text-lg text-muted">Rayan termine sa lecture…</p>}
      {state.preview && <ReportView markdown={state.preview} participants={participants} uploaderAlias={me} lang={lang} kicker="Aperçu" />}

      {(state.preview || error) && (
        <div className="mt-10 rounded-3xl bg-ink p-6 text-white">
          <p className="font-serif text-3xl leading-tight">La suite, c&apos;est là que ça devient vrai.</p>
          <p className="mt-2 text-white/70">
            Le rapport complet sur vos {totalMessages.toLocaleString("fr-FR")} messages, chapitre par chapitre. Paiement unique.
          </p>
          <button
            type="button"
            onClick={unlock}
            disabled={paying}
            className="mt-5 w-full rounded-2xl bg-white px-6 py-4 text-lg font-medium text-ink disabled:opacity-60"
          >
            {paying ? "Ouverture du paiement…" : `Lire le rapport complet · ${PRICES.report.label}`}
          </button>
          <p className="mt-3 text-center text-sm text-white/50">Apple Pay, Google Pay ou carte · paiement sécurisé par Stripe</p>
        </div>
      )}

      {error && <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
    </div>
  );
}

function Retry({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mt-8 rounded-2xl bg-red-50 p-5 text-red-800">
      <p>Rayan a eu un souci en écrivant ton rapport. Ton paiement est bien enregistré.</p>
      <button type="button" onClick={onRetry} className="mt-3 rounded-xl bg-red-800 px-4 py-2 text-white">
        Relancer l&apos;écriture
      </button>
    </div>
  );
}
