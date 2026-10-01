"use client";

import Image from "next/image";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { RayanAvatar } from "@/app/components/rayan";
import { ReportView } from "@/app/components/report-view";
import type { FollowUpTopic } from "@/lib/ai/pipeline";
import type { ReportLang } from "@/lib/chat/types";
import { PRICES } from "@/lib/pricing";
import type { LiveState } from "./chat-view";
import { WritingScreen } from "./writing-screen";

const INSPIRATION = [
  "Est-ce qu'elle/il m'aime vraiment autant que moi ?",
  "Qu'est-ce que j'aurais dû dire pendant notre plus grosse dispute ?",
  "Comment on se parlait au début, et qu'est-ce qui a changé ?",
  "Qu'est-ce que je ne vois pas chez moi dans cette conversation ?",
  "Est-ce qu'on a un avenir ensemble ? Sois honnête.",
];

type Props = {
  id: string;
  participants: Record<string, string>;
  me: string | null;
  lang: ReportLang;
  state: LiveState;
  setState: Dispatch<SetStateAction<LiveState>>;
};

export function FollowUps({ id, participants, me, lang, state, setState }: Props) {
  const [topics, setTopics] = useState<FollowUpTopic[]>(state.suggestions ?? []);
  const [picked, setPicked] = useState<Set<number>>(new Set([0, 1, 2]));
  const [text, setText] = useState("");
  const [showIdeas, setShowIdeas] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggestions are normally generated right after the report; fetch them if they aren't there yet
  useEffect(() => {
    if (topics.length) return;
    fetch(`/api/chats/${id}/suggestions`, { method: "POST" })
      .then((r) => r.json())
      .then((d) => setTopics(d.topics ?? []))
      .catch(() => {});
  }, [id, topics.length]);

  const writing = state.followUps.some((f) => f.status === "writing");
  const request = [
    ...topics.filter((_, i) => picked.has(i)).map((t) => `- ${t.title} : ${t.description}`),
    text.trim() ? `Ce que je veux savoir, avec mes mots : ${text.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  async function create() {
    setError(null);
    setPaying(true);
    const res = await fetch(`/api/chats/${id}/followup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Paiement indisponible.");
      setPaying(false);
      return;
    }
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    // Dev without Stripe: it's already being written
    setState((s) => ({ ...s, followUps: [...s.followUps, { id: data.followUpId, request, report: null, status: "writing" }] }));
    setPaying(false);
    setText("");
  }

  return (
    <>
      {state.followUps.map((f, i) => (
        <div key={f.id} className="mt-16 border-t-4 border-ink pt-10">
          {f.report ? (
            <ReportView
              markdown={f.report}
              participants={participants}
              uploaderAlias={me}
              lang={lang}
              kicker={`Rapport ${i + 2}`}
              pdfUrl={f.status === "done" ? `/api/chats/${id}/pdf?f=${f.id}` : undefined}
            />
          ) : f.status === "error" ? (
            <p className="rounded-2xl bg-red-50 p-5 text-red-800">Rayan a eu un souci sur ce rapport. Écris-nous, on le relance.</p>
          ) : (
            <WritingScreen participants={participants} me={me} totalMessages={0} perPerson={[]} firstDate={new Date().toISOString()} followUp />
          )}
        </div>
      ))}

      {!writing && (
        <section className="mt-16 rounded-3xl border border-line bg-soft/60 p-5 sm:p-7">
          <h2 className="text-[1.9rem] font-semibold">Continue l&apos;analyse</h2>
          <Image src="/rayan/enquete.webp" alt="" width={1400} height={788} className="mt-5 w-full rounded-2xl" />

          {topics.length > 0 && (
            <>
              <p className="mt-6 text-lg font-medium">Inclus dans le prochain rapport</p>
              <div className="mt-3 flex flex-col gap-3">
                {topics.map((t, i) => {
                  const on = picked.has(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        const next = new Set(picked);
                        if (on) next.delete(i);
                        else next.add(i);
                        setPicked(next);
                      }}
                      className={`rise rounded-2xl border bg-white p-4 text-left transition ${on ? "border-ink/30" : "border-line opacity-60"}`}
                      style={{ animationDelay: `${i * 120}ms` }}
                    >
                      <span className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${
                            on ? "bg-ink text-white" : "border border-line"
                          }`}
                        >
                          {on ? "✓" : ""}
                        </span>
                        <span>
                          <span className="block text-lg font-medium">
                            {t.title} {t.emoji}
                          </span>
                          <span className="mt-1 block text-muted">{t.description}</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-white">
            <div className="flex items-center gap-3 border-b border-line p-4">
              <RayanAvatar size={40} />
              <span className="text-lg font-medium">Écris à Rayan</span>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              maxLength={1200}
              placeholder="Je pense que… Tu as oublié… Je voudrais savoir si…"
              className="w-full resize-none p-4 text-lg outline-none"
            />
            <button type="button" onClick={() => setShowIdeas(!showIdeas)} className="w-full border-t border-line p-3 text-muted">
              💡 Besoin d&apos;inspiration ? {showIdeas ? "▴" : "▾"}
            </button>
            {showIdeas && (
              <div className="flex flex-col gap-2 border-t border-line p-3">
                {INSPIRATION.map((idea) => (
                  <button key={idea} type="button" onClick={() => setText(idea)} className="rounded-xl bg-soft px-3 py-2 text-left">
                    {idea}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!request || paying}
            onClick={create}
            className="mt-6 w-full rounded-2xl bg-ink px-6 py-4 text-lg font-medium text-white shadow-[0_10px_30px_-8px_rgba(79,143,247,0.7)] disabled:bg-[#9a9a9a]"
          >
            {paying ? "Ouverture du paiement…" : `✨ Créer mon prochain rapport · ${PRICES.followUp.label}`}
          </button>
          {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
        </section>
      )}
    </>
  );
}
