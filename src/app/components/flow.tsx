"use client";

import { useEffect, useState } from "react";
import { RayanAvatar } from "@/app/components/rayan";
import { useI18n } from "@/i18n/client";

// Shared pieces of the upload flow and the story: a header where progress is an orange ring
// around Rayan, his questions as chat bubbles (typing dots first), and the bottom button.

export function FlowHeader({ step, total, onBack }: { step: number; total: number; onBack: () => void }) {
  const { t } = useI18n();
  const r = 23;
  const c = 2 * Math.PI * r;
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-2.5">
        <button
          type="button"
          aria-label={t.common.back}
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-lg transition hover:border-ink/30 active:scale-95"
        >
          ←
        </button>
        <div className="flex flex-1 items-center justify-center gap-2.5">
          <span className="relative flex h-[52px] w-[52px] items-center justify-center">
            <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="26" cy="26" r={r} fill="none" stroke="#f1ece8" strokeWidth="3" />
              <circle
                cx="26"
                cy="26"
                r={r}
                fill="none"
                stroke="#ff5a1f"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - (step + 1) / total)}
                className="transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(.2,.9,.3,1)]"
              />
            </svg>
            <RayanAvatar size={40} />
          </span>
          <span className="leading-tight">
            <span className="block font-serif text-lg leading-none">Rayan</span>
            <span className="block text-[12px] text-muted tabular-nums">{t.common.stepOf(step + 1, total)}</span>
          </span>
        </div>
        <span className="w-10" />
      </div>
    </header>
  );
}

/** Rayan's question: a short "typing…" beat, then the bubble pops */
export function RayanSays({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
  const [typed, setTyped] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setTyped(true), 420);
    return () => clearTimeout(id);
  }, []);
  return (
    <div className="flex items-end gap-2.5">
      <RayanAvatar size={34} />
      {typed ? (
        <div className="flow-pop max-w-[88%] rounded-[22px] rounded-bl-md bg-soft px-4 py-3">
          <h1 className="text-balance font-serif text-[1.65rem] leading-[1.12]">{children}</h1>
          {hint && <p className="mt-1.5 text-[15px] leading-snug text-muted">{hint}</p>}
        </div>
      ) : (
        <div className="flex items-center gap-1 rounded-[22px] rounded-bl-md bg-soft px-4 py-4" aria-hidden>
          {[0, 1, 2].map((d) => (
            <span key={d} className="flow-dot h-2 w-2 rounded-full bg-ink/40" style={{ animationDelay: `${d * 140}ms` }} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Answers appear just after the question */
export function FlowAnswers({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flow-answers ${className ?? ""}`} style={{ animationDelay: "520ms" }}>
      {children}
    </div>
  );
}

export function FlowButton({ label, disabled, onClick, accent = false }: { label: string; disabled?: boolean; onClick: () => void; accent?: boolean }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 bg-gradient-to-t from-paper via-paper to-transparent px-5 pb-6 pt-8">
      <div className="mx-auto max-w-xl">
        <button
          type="button"
          disabled={disabled}
          onClick={onClick}
          className={`group flex w-full items-center justify-center gap-3 rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white transition active:scale-[0.99] disabled:bg-[#b9b5b1] ${
            accent ? "shadow-[0_16px_36px_-12px_rgba(255,90,31,0.8)]" : ""
          }`}
        >
          {label.replace(/\s*→$/, "")}
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform duration-300 group-enabled:group-hover:translate-x-1 group-disabled:bg-white/30">
            →
          </span>
        </button>
      </div>
    </div>
  );
}
