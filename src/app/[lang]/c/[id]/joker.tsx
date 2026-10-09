"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { httpCode, logIssue } from "@/lib/client-issues";
import { JOKER_LIMITS, type JokerAnswer, type JokerInput, type JokerMode } from "@/lib/joker/types";
import { track } from "@/lib/pixel";

// The Joker under a bought report (lib/ai/joker.ts): "what do I answer?" or "do I send this?", answered
// by Rayan who read the whole chat. 1 comes with each report, packs of 10 after that.

export type JokerView = { id: string; createdAt: string; mode: JokerMode; input: JokerInput; answer: JokerAnswer | null };

type Props = {
  id: string;
  initial: { balance: number; history: JokerView[] };
  /** The other person in a two-person chat (null for a group) */
  otherName: string | null;
  /** Last day of the export, already formatted */
  exportDate: string;
  packPrice: string;
};

function CardIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="6" y="3" width="12" height="18" rx="2" />
      <path d="M12 8l1.4 2.8 3 .4-2.2 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.2-2.1 3-.4z" />
    </svg>
  );
}

function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {}
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
      className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-semibold"
    >
      {done ? `✓ ${t.joker.copied}` : t.joker.copy}
    </button>
  );
}

/** Rayan's answer, both modes */
function JokerResult({ joker }: { joker: JokerView }) {
  const { t } = useI18n();
  const j = t.joker;
  const a = joker.answer;
  if (!a) return null;
  const label = "text-xs font-bold uppercase tracking-[0.15em] text-muted";
  return (
    <div className="flex flex-col gap-4 rounded-[26px] border border-line bg-white p-5">
      <div className={`max-w-[88%] rounded-[20px] px-4 py-2.5 text-[15px] leading-snug ${a.mode === "reply" ? "self-start rounded-bl-md bg-soft" : "self-end rounded-br-md bg-[#dcf8c6]"}`}>
        {joker.input.message}
      </div>

      {a.mode === "reply" ? (
        <>
          <div>
            <p className={label}>{j.meaningTitle}</p>
            <p className="mt-1.5 leading-relaxed">{a.meaning}</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <p className={label}>{j.optionsTitle}</p>
            {a.options.map((o, i) => (
              <div key={i} className={`rounded-[18px] p-3.5 ${i === a.best ? "border-2 border-ink" : "border border-line"}`}>
                <p className="flex items-center gap-2 text-sm font-semibold capitalize">
                  {o.tone}
                  {i === a.best && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">{j.best}</span>}
                </p>
                <p className="mt-1 text-[16px] leading-snug">{o.text}</p>
                <p className="mt-1 text-sm leading-snug text-muted">{o.why}</p>
                <CopyButton text={o.text} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <p
            className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 ${a.verdict === "send" ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]" : a.verdict === "tweak" ? "border-[#fed7aa] bg-[#fff7ed] text-[#9a3412]" : "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"}`}
          >
            <span className={`h-3 w-3 shrink-0 rounded-full ${a.verdict === "send" ? "bg-[#16a34a]" : a.verdict === "tweak" ? "bg-[#ea580c]" : "bg-[#dc2626]"}`} />
            <span className="font-bold">{j.verdict[a.verdict]}</span>
            <span className="text-sm">{a.headline}</span>
          </p>
          <div>
            <p className={label}>{j.readingTitle}</p>
            <p className="mt-1.5 leading-relaxed">{a.reading}</p>
          </div>
          {a.rewrite && (
            <div className="rounded-[18px] border-2 border-ink p-3.5">
              <p className="flex items-center gap-2 text-sm font-semibold">
                {j.rewriteTitle}
                <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">{j.toSend}</span>
              </p>
              <p className="mt-1 text-[16px] leading-snug">{a.rewrite}</p>
              <p className="mt-1 text-sm leading-snug text-muted">{a.why}</p>
              <CopyButton text={a.rewrite} />
            </div>
          )}
          {!a.rewrite && a.why && <p className="text-sm text-muted">{a.why}</p>}
        </>
      )}

      {a.timing && <p className="rounded-2xl bg-[#fff3ec] px-4 py-3 text-sm leading-snug text-[#7c2d12]">🕑 {a.timing}</p>}
      {a.caution && <p className="rounded-2xl bg-soft px-4 py-3 text-sm leading-snug">⚠️ {a.caution}</p>}
    </div>
  );
}

export function Joker({ id, initial, otherName, exportDate, packPrice }: Props) {
  const { t } = useI18n();
  const j = t.joker;
  const [balance, setBalance] = useState(initial.balance);
  const [history, setHistory] = useState(initial.history);
  const [mode, setMode] = useState<JokerMode | null>(null);
  const [message, setMessage] = useState("");
  const [goal, setGoal] = useState("");
  const [recent, setRecent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<string | null>(null);

  async function play() {
    if (!mode || message.trim().length < 2) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/chats/${id}/joker`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, message, goal, recent }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) {
      logIssue("joker.play", res ? httpCode(res.status, data.error) : "connection", { chatId: id, extra: { mode } });
      setError(errorText(t, data.error, "jokerFailed"));
      if (data.error === "noJoker") setBalance(0);
      return;
    }
    setHistory((h) => [data.joker, ...h]);
    setLatest(data.joker.id);
    setBalance(data.balance);
    setMode(null);
    setMessage("");
    setGoal("");
    setRecent("");
    requestAnimationFrame(() => document.getElementById(`joker-${data.joker.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function buy() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/chats/${id}/jokers`, { method: "POST" }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok || !data.url) {
      logIssue("joker.checkout", res ? httpCode(res.status, data.error) : "connection", { chatId: id });
      setError(errorText(t, data.error, "paymentUnavailable"));
      setBusy(false);
      return;
    }
    track("InitiateCheckout", { content_name: "jokers" });
    window.location.href = data.url;
  }

  const current = history.find((h) => h.id === latest);
  const past = history.filter((h) => h.id !== latest);
  const field = "w-full resize-none rounded-2xl border-0 bg-white px-4 py-3 text-[16px] text-ink placeholder:text-[#8a8a8a]";

  return (
    <section id="joker" className="mt-10 scroll-mt-24">
      <div className="relative overflow-hidden rounded-[30px] bg-ink p-5 text-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]">
        <span aria-hidden className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/30 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent">
            <CardIcon />
          </span>
          <div className="flex-1">
            <p className="font-serif text-[1.7rem] leading-none">{j.title}</p>
            <p className="mt-1 text-sm text-white/60">{j.count(balance)}</p>
          </div>
        </div>

        {mode ? (
          <div className="relative mt-5 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-1 rounded-full bg-white/10 p-1 text-sm font-semibold">
              {(["reply", "send"] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-full py-2.5 transition ${mode === m ? "bg-white text-ink" : "text-white/70"}`}>
                  {m === "reply" ? j.tabReply : j.tabSend}
                </button>
              ))}
            </div>
            <p className="text-[15px] leading-snug text-white/80">{mode === "reply" ? j.replyAsk : j.sendAsk}</p>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {mode === "reply" ? j.theirMessage : j.yourMessage}
              <textarea rows={4} maxLength={JOKER_LIMITS.message} value={message} onChange={(e) => setMessage(e.target.value)} className={field} />
            </label>
            {mode === "reply" && (
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                <span>
                  {j.goal} <span className="font-normal text-white/50">({j.optional})</span>
                </span>
                <textarea rows={2} maxLength={JOKER_LIMITS.goal} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={j.goalPlaceholder} className={field} />
              </label>
            )}
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-white/80">
                {j.recent} <span className="font-normal text-white/50">({j.optional})</span>
              </summary>
              <textarea rows={3} maxLength={JOKER_LIMITS.recent} value={recent} onChange={(e) => setRecent(e.target.value)} placeholder={j.recentPlaceholder} className={`${field} mt-2`} />
            </details>
            <p className="text-xs leading-snug text-white/50">{j.exportDate(exportDate)}</p>
            {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button
              type="button"
              onClick={play}
              disabled={busy || message.trim().length < 2}
              className="group mt-1 flex items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60"
            >
              {busy ? j.thinking : j.use}
              {!busy && <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white">→</span>}
            </button>
          </div>
        ) : balance > 0 ? (
          <div className="relative mt-4 flex flex-col gap-3">
            <p className="text-[15px] leading-snug text-white/80">{otherName ? j.intro(otherName) : j.introGroup}</p>
            {(["reply", "send"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className="flex items-center gap-3 rounded-[18px] bg-white px-4 py-3.5 text-left text-ink transition active:scale-[0.99]">
                <span className="text-xl" aria-hidden>
                  {m === "reply" ? "💬" : "✍️"}
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{m === "reply" ? (otherName ? j.replyTitle(otherName) : j.replyTitleGroup) : j.sendTitle}</span>
                  <span className="block text-sm text-muted">{m === "reply" ? j.replyHint : j.sendHint}</span>
                </span>
                <span aria-hidden className="text-lg">›</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="relative mt-4 flex flex-col gap-3">
            <p className="text-[15px] leading-snug text-white/80">{j.noneLeft}</p>
            <div className="flex items-baseline justify-between">
              <span className="font-serif text-[1.9rem] leading-none">{j.packTitle}</span>
              <span className="font-serif text-[1.9rem] leading-none">{packPrice}</span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {j.packPerks.map((p) => (
                <li key={p} className="flex gap-2 text-[15px] text-white/85">
                  <span className="text-accent">✓</span>
                  {p}
                </li>
              ))}
            </ul>
            {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button type="button" onClick={buy} disabled={busy} className="flex items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60">
              {busy ? t.common.openingPayment.replace(/\s*→$/, "") : j.packCta}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white">→</span>
            </button>
            <p className="text-center text-sm text-white/50">{t.chat.paymentMethods}</p>
            <p className="text-center text-sm text-white/60">{j.newReport}</p>
          </div>
        )}
      </div>

      {current && (
        <div id={`joker-${current.id}`} className="mt-4 scroll-mt-24">
          <JokerResult joker={current} />
          {balance > 0 && !mode && (
            <button type="button" onClick={() => setMode("reply")} className="mt-3 w-full rounded-2xl border border-line py-3 font-semibold">
              {j.another}
            </button>
          )}
        </div>
      )}

      {past.length > 0 && (
        <details className="mt-4 rounded-[22px] border border-line bg-white">
          <summary className="cursor-pointer list-none p-4 font-semibold [&::-webkit-details-marker]:hidden">{j.history(past.length)}</summary>
          <div className="flex flex-col gap-4 px-3 pb-3">
            {past.map((h) => (
              <div key={h.id} id={`joker-${h.id}`}>
                <p className="mb-1.5 px-2 text-xs text-muted">{new Date(h.createdAt).toLocaleString()}</p>
                <JokerResult joker={h} />
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
