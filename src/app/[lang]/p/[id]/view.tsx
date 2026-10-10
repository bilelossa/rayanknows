"use client";

import { useEffect, useRef, useState } from "react";
import { httpCode, logIssue } from "@/lib/client-issues";
import type { ChatLook } from "@/app/components/motion";
import { RayanAvatar } from "@/app/components/rayan";
import { ReportView } from "@/app/components/report-view";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import type { ReportLang } from "@/lib/chat/types";
import type { Facet } from "@/lib/portrait/compare";
import type { PortraitStatus, Relation } from "@/lib/portrait/types";

const EMOJI: Record<Relation, string> = {
  mother: "👩",
  father: "👨",
  partner: "❤️",
  ex: "💔",
  crush: "👀",
  friend: "🤝",
  friends: "🍻",
  family: "🏡",
  sibling: "👫",
  work: "💼",
  other: "✨",
};

type State = { preview: string | null; report: string | null; reportStatus: PortraitStatus };

type Props = {
  id: string;
  meName: string;
  lang: ReportLang;
  participants: Record<string, string>;
  labels: string[];
  look: ChatLook;
  facets: Facet[];
  shared: string[];
  /** Formatted in the visitor's currency; full and deducted only when their report price is taken off */
  price: { amount: string; full: string | null; deducted: string | null };
  initial: State;
};

export function PortraitView({ id, meName, lang, participants, labels, look, facets, shared, price, initial }: Props) {
  const { t } = useI18n();
  const v = t.portrait.view;
  const [state, setState] = useState<State>(initial);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const asked = useRef(false);
  const writing = state.reportStatus === "writing";

  useEffect(() => {
    if (!writing) return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/portraits/${id}/status`, { cache: "no-store" });
      if (res.ok) setState(await res.json());
    }, 1500);
    return () => clearInterval(timer);
  }, [id, writing]);

  // The free preview is written when they land here
  useEffect(() => {
    if (state.preview || asked.current || state.reportStatus !== "none") return;
    asked.current = true;
    fetch(`/api/portraits/${id}/preview`, { method: "POST" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok) setState((s) => ({ ...s, preview: data.preview }));
        // Already had their free portrait preview: straight to the paid portrait
        else if (res.status === 402 && data.error === "previewUsed") setBlocked(true);
        else {
          logIssue("portrait.preview", httpCode(res.status, data.error), { extra: { portrait: id } });
          setError(errorText(t, data.error, "previewFailed"));
        }
      })
      .catch((e: unknown) => {
        logIssue("portrait.preview", "connection", { message: String(e), extra: { portrait: id } });
        setError(t.errors.connection);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per portrait
  }, [id, state.preview]);

  async function unlock() {
    setPaying(true);
    setError(null);
    const res = await fetch(`/api/portraits/${id}/checkout`, { method: "POST" }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      logIssue("portrait.checkout", res ? httpCode(res.status, data.error) : "connection", { extra: { portrait: id } });
      setError(errorText(t, data.error, "paymentUnavailable"));
      setPaying(false);
      return;
    }
    if (data.url) window.location.href = data.url;
    else setState((s) => ({ ...s, reportStatus: "writing" }));
  }

  if (state.report || writing || state.reportStatus === "error") {
    return (
      <>
        {state.report ? (
          <ReportView
            markdown={state.report}
            participants={participants}
            uploaderAlias={meName}
            lang={lang}
            kicker={v.kicker}
            about={labels.join(", ")}
            look={look}
            pdfUrl={state.reportStatus === "done" ? `/api/portraits/${id}/pdf` : undefined}
          />
        ) : (
          writing && <PortraitWriting labels={labels} />
        )}
        {state.reportStatus === "error" && (
          <div className="mt-8 rounded-2xl bg-red-50 p-5 text-red-800">
            <p>{v.error}</p>
            <button type="button" onClick={unlock} className="mt-3 rounded-xl bg-red-800 px-4 py-2 text-white">
              {t.chat.retry}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div>
      <Facets facets={facets} shared={shared} />

      <div className="mt-12">
        {state.preview ? (
          <ReportView markdown={state.preview} participants={participants} uploaderAlias={meName} lang={lang} kicker={v.previewKicker} about={labels.join(", ")} look={look} />
        ) : (
          blocked ? (
            <p className="rounded-[26px] border border-line bg-white p-5 text-center leading-relaxed">{t.portrait.previewUsed}</p>
          ) : !error && (
            <div className="flex flex-col items-center py-16">
              <span className="flex gap-1.5" aria-hidden>
                {[0, 1, 2].map((d) => (
                  <span key={d} className="flow-dot h-2.5 w-2.5 rounded-full bg-accent" style={{ animationDelay: `${d * 140}ms` }} />
                ))}
              </span>
              <p className="mt-4 text-center text-lg text-muted">{v.finishing}</p>
            </div>
          )
        )}
      </div>

      {(state.preview || error || blocked) && (
        <div className="relative mt-4">
          <div aria-hidden className="pointer-events-none -mt-2 select-none space-y-3 px-1 blur-[5px]">
            {[96, 100, 88, 92, 70].map((w, i) => (
              <span key={i} className="block h-3.5 rounded-full bg-ink/15" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="relative -mt-10 overflow-hidden rounded-[30px] bg-ink p-6 pt-8 text-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]">
            <span aria-hidden className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/40 blur-3xl" />
            <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-2xl">🔒</span>
            <p className="relative mt-4 font-serif text-[2rem] leading-tight">{v.paywallTitle}</p>
            <p className="relative mt-2 text-white/70">{v.paywallText(labels.length)}</p>
            <p className="relative mt-5 flex flex-wrap items-baseline gap-x-2">
              {price.full && <s className="text-white/50">{price.full}</s>}
              <span className={`font-serif text-[2.2rem] leading-none ${price.full ? "text-accent" : ""}`}>{price.amount}</span>
              {price.deducted && <span className="text-sm text-white/60">{v.deducted(price.deducted)}</span>}
            </p>
            <button
              type="button"
              onClick={unlock}
              disabled={paying}
              className="group relative mt-5 flex w-full items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60"
            >
              {paying ? t.common.openingPayment : v.unlock}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform duration-300 group-hover:translate-x-1">→</span>
            </button>
            <p className="relative mt-3 text-center text-sm text-white/50">{t.chat.paymentMethods}</p>
          </div>
        </div>
      )}
      {error && <p className="mt-6 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
    </div>
  );
}

/** The uploader in each conversation, side by side (exact numbers, free) */
function Facets({ facets, shared }: { facets: Facet[]; shared: string[] }) {
  const { t, intl } = useI18n();
  const v = t.portrait.view;
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  const time = (s: number | null) => {
    if (s === null) return "—";
    const [unit, value] = s < 60 ? (["second", s] as const) : s < 3600 ? (["minute", Math.round(s / 60)] as const) : (["hour", Math.round(s / 360) / 10] as const);
    return new Intl.NumberFormat(intl, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: 1 }).format(value);
  };
  return (
    <section>
      <div className="flex items-end gap-2.5">
        <RayanAvatar size={34} />
        <div className="flow-pop rounded-[22px] rounded-bl-md bg-soft px-4 py-3">
          <h1 className="font-serif text-[1.65rem] leading-[1.12]">{v.facetsTitle}</h1>
          <p className="mt-1 text-[15px] text-muted">{v.facetsHint}</p>
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        {facets.map((f, i) => (
          <div key={f.n} className="rise rounded-[26px] border border-line bg-white p-4" style={{ animationDelay: `${i * 90}ms` }}>
            <p className="flex items-center gap-2 text-lg font-semibold">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-soft text-lg">{EMOJI[f.relation]}</span>
              {f.label}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[14px]">
              <Stat label={v.iStart} value={f.iStart === null ? "—" : pct(f.iStart)} />
              <Stat label={v.share} value={pct(f.myShare)} />
              <Stat label={v.myReply} value={time(f.myReply)} strong />
              <Stat label={v.theirReply} value={time(f.theirReply)} />
              <Stat label={v.lateNight} value={pct(f.myLateNight)} />
              <Stat label={v.words} value={f.myTopWords.slice(0, 2).join(", ") || "—"} />
            </div>
          </div>
        ))}
      </div>
      {shared.length > 0 && (
        <p className="mt-4 rounded-2xl bg-[#fff3ec] px-4 py-3 text-[15px]">
          ✦ <b>{v.words}</b> : {shared.slice(0, 5).join(", ")}
        </p>
      )}
    </section>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-2xl bg-soft px-3 py-2.5">
      <p className="text-[12px] text-muted">{label}</p>
      <p className={`mt-0.5 truncate text-[17px] font-bold ${strong ? "text-accent" : ""}`}>{value}</p>
    </div>
  );
}

/** While the portrait is written: Rayan reading each conversation in turn, then linking them */
function PortraitWriting({ labels }: { labels: string[] }) {
  const { t } = useI18n();
  const v = t.portrait.view;
  const steps = [...labels.map((l) => v.writingRead(l)), v.writingLinks, v.writingWrites];
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setElapsed((Date.now() - started) / 1000), 500);
    return () => clearInterval(timer);
  }, []);
  // ~25 s per conversation read, then the writing
  const current = Math.min(steps.length - 1, Math.floor(elapsed / 25));
  const progress = Math.min(0.96, 1 - Math.exp(-elapsed / (labels.length * 25 + 60) * 2));
  return (
    <div className="pt-4">
      <div className="relative overflow-hidden rounded-3xl">
        <video autoPlay muted loop playsInline poster="/rayan/enquete.webp" className="block w-full">
          <source src="/rayan/enquete.webm" type="video/webm" />
          <source src="/rayan/enquete.mp4" type="video/mp4" />
        </video>
      </div>
      <h1 className="mt-8 text-center font-serif text-[2.2rem] leading-tight">{v.writingTitle}</h1>
      <ol className="mx-auto mt-5 flex max-w-sm flex-col gap-2" aria-live="polite">
        {steps.map((label, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={i} className={`flex items-center gap-3 rounded-2xl px-4 py-3 transition-all duration-500 ${now ? "bg-white shadow-[0_12px_30px_-16px_rgba(0,0,0,0.35)] ring-1 ring-line" : done ? "opacity-55" : "opacity-30"}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ${done ? "bg-accent text-white" : now ? "writing-spin border-2 border-accent/30 border-t-accent" : "border-2 border-line"}`}>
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
      <div className="mt-10 rounded-2xl bg-soft p-4 text-center text-muted">
        {t.writing.closeHint}
        <br />
        <span className="text-sm">{t.writing.spamHint}</span>
      </div>
      <style>{`
        .writing-spin { animation: writing-spin .9s linear infinite }
        @keyframes writing-spin { to { transform: rotate(360deg) } }
        .writing-bar { background: linear-gradient(90deg, #ff5a1f, #ff9a5c, #ff5a1f); background-size: 200% 100%; animation: writing-bar 1.6s linear infinite }
        @keyframes writing-bar { to { background-position: -200% 0 } }
      `}</style>
    </div>
  );
}
