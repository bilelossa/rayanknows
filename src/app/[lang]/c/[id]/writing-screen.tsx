"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";

type Props = {
  participants: Record<string, string>;
  me: string | null;
  totalMessages: number;
  perPerson: { alias: string; messages: number }[];
  firstDate: string;
  /** Follow-up reports skip the "reading" steps */
  followUp?: boolean;
};

const FLOATERS = ["💬", "❤️", "😂", "🫣", "💔", "🌙", "📍", "🥹", "🔥", "✨"];

/** Shown between payment and the first words of the report. Long chats take a minute to read. */
export function WritingScreen({ participants, me, totalMessages, perPerson, firstDate, followUp }: Props) {
  const { t, intl, num } = useI18n();
  const w = t.writing;
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const t = setInterval(() => setElapsed((Date.now() - started) / 1000), 250);
    return () => clearInterval(t);
  }, []);

  const name = (alias: string) => (alias === me ? w.you : (participants[alias] ?? alias));
  const others = perPerson.filter((p) => p.alias !== me);
  const month = new Date(firstDate).toLocaleDateString(intl, { month: "long", year: "numeric", timeZone: "UTC" });

  const steps = followUp
    ? w.followUpSteps
    : [
        w.steps.open,
        w.steps.firstMessages(month),
        ...others.slice(0, 2).map((p) => w.steps.readsOf(num(p.messages), name(p.alias))),
        me ? w.steps.thenYours : w.steps.eachOne,
        w.steps.highlights,
        w.steps.turningPoint,
        w.steps.unsaid,
        w.steps.breath,
        w.steps.writes,
      ];

  // Long chats are read in slices first, so they take longer before the first word
  const expected = followUp ? 25 : totalMessages > 15_000 ? 110 : 35;
  const progress = Math.min(0.96, 1 - Math.exp(-elapsed / (expected / 2.2)));
  const current = Math.min(steps.length - 1, Math.floor((elapsed / expected) * steps.length));
  // A short window of the checklist: the last two done, the current one, the next one
  const from = Math.max(0, current - 2);

  return (
    <div className="pt-4">
      <div className="relative overflow-hidden rounded-3xl">
        {/* Rayan reading, looping; the still image shows while it loads or if motion is reduced */}
        <video autoPlay muted loop playsInline poster="/rayan/enquete.webp" className="block w-full" aria-label={w.videoLabel}>
          <source src="/rayan/enquete.webm" type="video/webm" />
          <source src="/rayan/enquete.mp4" type="video/mp4" />
        </video>
        {FLOATERS.map((e, i) => (
          <span
            key={i}
            aria-hidden
            className="pointer-events-none absolute bottom-0 text-2xl"
            style={{ left: `${6 + i * 9.3}%`, animation: `floatup ${5 + (i % 4)}s ease-in ${i * 0.7}s infinite` }}
          >
            {e}
          </span>
        ))}
      </div>

      <h1 className="mt-8 text-center font-serif text-[2.2rem] leading-tight">{w.title}</h1>

      <ol className="mx-auto mt-5 flex max-w-sm flex-col gap-2" aria-live="polite">
        {steps.slice(from, current + 2).map((label, j) => {
          const i = from + j;
          const done = i < current;
          const now = i === current;
          return (
            <li
              key={i}
              className={`rise flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition-all duration-500 ${
                now ? "bg-white shadow-[0_12px_30px_-16px_rgba(0,0,0,0.35)] ring-1 ring-line" : done ? "opacity-55" : "opacity-30"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${
                  done ? "bg-accent text-white" : now ? "border-2 border-accent/30 border-t-accent writing-spin" : "border-2 border-line"
                }`}
              >
                {done ? "✓" : ""}
              </span>
              <span className={now ? "font-medium" : ""}>{label}</span>
            </li>
          );
        })}
      </ol>

      <div className="relative mx-auto mt-6 h-2.5 max-w-sm overflow-hidden rounded-full bg-soft">
        <div className="writing-bar h-full rounded-full transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
      </div>
      {!followUp && (
        <p className="mt-3 text-center text-sm text-muted tabular-nums">{w.toRead(num(totalMessages))}</p>
      )}

      <div className="mt-10 rounded-2xl bg-soft p-4 text-center text-muted">
        {w.closeHint}
        <br />
        <span className="text-sm">{w.spamHint}</span>
      </div>

      <style>{`
        .writing-spin { animation: writing-spin .9s linear infinite }
        @keyframes writing-spin { to { transform: rotate(360deg) } }
        .writing-bar { background: linear-gradient(90deg, #ff5a1f, #ff9a5c, #ff5a1f); background-size: 200% 100%; animation: writing-bar 1.6s linear infinite }
        @keyframes writing-bar { to { background-position: -200% 0 } }
        @keyframes floatup { 0% { transform: translateY(20px) scale(.6); opacity: 0 } 15% { opacity: 1 } 100% { transform: translateY(-260px) scale(1.1); opacity: 0 } }
        @media (prefers-reduced-motion: reduce) { img, span[aria-hidden], .writing-spin, .writing-bar { animation: none !important } }
      `}</style>
    </div>
  );
}
