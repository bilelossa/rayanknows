"use client";

import Image from "next/image";
import { httpCode, logIssue } from "@/lib/client-issues";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { RayanSays } from "@/app/components/flow";
import { RayanAvatar } from "@/app/components/rayan";
import type { ChatLook } from "@/app/components/motion";
import { ReportView } from "@/app/components/report-view";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import type { FollowUpTopic } from "@/lib/ai/pipeline";
import type { ReportLang } from "@/lib/chat/types";
import { track } from "@/lib/pixel";
import type { LiveState } from "./chat-view";
import { WritingScreen } from "./writing-screen";

type Props = {
  id: string;
  participants: Record<string, string>;
  me: string | null;
  lang: ReportLang;
  look: ChatLook;
  state: LiveState;
  setState: Dispatch<SetStateAction<LiveState>>;
};

export function FollowUps({ id, participants, me, lang, look, state, setState }: Props) {
  const { t } = useI18n();
  const f = t.followUp;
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
    text.trim() ? `${f.ownWords} ${text.trim()}` : "",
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
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      logIssue("followup.checkout", res ? httpCode(res.status, data.error) : "connection", { chatId: id });
      setError(errorText(t, data.error, "paymentUnavailable"));
      setPaying(false);
      return;
    }
    if (data.url) {
      track("InitiateCheckout", { content_name: "followup" });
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
      {state.followUps.map((fu, i) => (
        <div key={fu.id} className="mt-16 rounded-[30px] bg-[#faf7f2] px-4 py-8 sm:px-6">
          {fu.report ? (
            <ReportView
              markdown={fu.report}
              participants={participants}
              uploaderAlias={me}
              lang={lang}
              kicker={f.kicker(i + 2)}
              look={look}
              pdfUrl={fu.status === "done" ? `/api/chats/${id}/pdf?f=${fu.id}` : undefined}
            />
          ) : fu.status === "error" ? (
            <p className="rounded-2xl bg-red-50 p-5 text-red-800">{f.error}</p>
          ) : (
            <WritingScreen participants={participants} me={me} totalMessages={0} perPerson={[]} firstDate={new Date().toISOString()} followUp />
          )}
        </div>
      ))}

      {!writing && (
        <section className="mt-16">
          <div className="flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            <span className="text-accent">✦</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className="mt-10">
            <RayanSays>{f.title}</RayanSays>
          </div>
          <Image src="/rayan/enquete.webp" alt="" width={1400} height={788} className="mt-5 w-full rounded-[26px]" />

          {topics.length > 0 && (
            <>
              <p className="mt-7 text-[13px] font-semibold uppercase tracking-[0.18em] text-muted">{f.included}</p>
              <div className="mt-3 flex flex-col gap-2.5">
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
                      className={`rise rounded-[22px] border-2 p-4 text-left transition ${on ? "border-ink bg-white" : "border-transparent bg-soft opacity-70"}`}
                      style={{ animationDelay: `${i * 120}ms` }}
                    >
                      <span className="flex items-start gap-3">
                        <span className="text-2xl leading-none">{t.emoji}</span>
                        <span className="flex-1">
                          <span className="block text-lg font-semibold leading-snug">{t.title}</span>
                          <span className="mt-1 block text-muted">{t.description}</span>
                        </span>
                        <span
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm transition ${
                            on ? "bg-accent text-white" : "border-2 border-line"
                          }`}
                        >
                          {on ? "✓" : ""}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-6 overflow-hidden rounded-[24px] bg-bubble-me/60 p-1.5 ring-accent transition focus-within:ring-2">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <RayanAvatar size={32} />
              <span className="font-semibold">{f.writeTo}</span>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              maxLength={1200}
              placeholder={f.placeholder}
              className="w-full resize-none rounded-[20px] bg-white/85 p-4 text-lg outline-none"
            />
            <button type="button" onClick={() => setShowIdeas(!showIdeas)} className="w-full px-3 py-2.5 text-left font-medium text-ink/70">
              {f.needIdeas} {showIdeas ? "▴" : "▾"}
            </button>
            {showIdeas && (
              <div className="flex flex-wrap gap-2 px-2 pb-2">
                {f.ideas.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setText(idea)}
                    className="rise rounded-full bg-white px-3.5 py-2 text-left text-[15px] transition hover:text-accent"
                  >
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
            className="group mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white shadow-[0_16px_36px_-12px_rgba(255,90,31,0.7)] transition active:scale-[0.99] disabled:bg-[#b9b5b1] disabled:shadow-none"
          >
            {(paying ? t.common.openingPayment : f.create).replace(/\s*→$/, "")}
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent transition-transform duration-300 group-hover:translate-x-1">→</span>
          </button>
          {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
        </section>
      )}
    </>
  );
}
