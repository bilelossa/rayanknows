"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useCountUp } from "@/app/components/motion";
import { RayanClip, type Clip } from "@/app/components/rayan-clip";
import { useI18n } from "@/i18n/client";

// "How it works": a phone running the three steps on a loop (share the export to Rayan,
// Rayan reads with his magnifier, the verdict lands), with Rayan standing next to it and
// reacting to each step. Numbered tabs underneath fill up like a timer and can be tapped.

const STEP_MS = [4600, 5600, 6600];
const CLIPS: Clip[] = ["show", "surprise", "point"];

export function Demo() {
  const { t } = useI18n();
  const l = t.landing;
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const [live, setLive] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Starts when half of it is on screen, pauses when it leaves
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: 0.45 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => {
      setStep((s) => (s + 1) % 3);
      setRun((r) => r + 1);
    }, STEP_MS[step]);
    return () => clearTimeout(timer);
  }, [live, step, run]);

  const go = (i: number) => {
    setStep(i);
    setRun((r) => r + 1);
  };
  const k = `${step}-${run}-${live}`;

  return (
    <div ref={root}>
      <p className="text-center text-xs font-semibold uppercase tracking-[0.25em] text-accent">{l.howKicker}</p>
      <h2 className="mt-2 text-balance text-center font-serif text-[2.3rem] leading-tight">{l.howTitle}</h2>

      <div className="relative mx-auto mt-6 h-[540px] w-full max-w-[400px]">
        {/* Warm floor under the scene */}
        <div aria-hidden className="absolute inset-x-4 bottom-6 top-16 rounded-[44px] bg-[radial-gradient(90%_70%_at_30%_70%,#ffe3d4,#fff4ec_55%,transparent_80%)]" />

        {/* Rayan, reacting to each step */}
        <div
          className="pointer-events-none absolute bottom-0 left-[-22px] z-20 h-[330px] w-[200px] overflow-hidden transition-transform duration-700 ease-[cubic-bezier(.2,.9,.3,1)] [mask-image:linear-gradient(#000_82%,transparent)] sm:left-[-40px] sm:w-[220px]"
          // Pointing at the verdict: step back so his hand stays off the text
          style={{ transform: step === 2 ? "translate(-26px, 26px)" : "none" }}
        >
          <RayanClip key={`${step}-${run}`} clip={CLIPS[step]} playing={live} className="absolute left-0 top-[6px] h-[372px] w-full sm:h-[410px]" />
        </div>

        {/* The phone */}
        <div className="absolute right-0 top-0 z-10 h-[500px] w-[244px] rounded-[46px] bg-ink p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.55),inset_0_0_0_2px_#2a2a2a] sm:right-2">
          <div className="relative h-full w-full overflow-hidden rounded-[38px] bg-white">
            <div className="absolute left-1/2 top-2 z-30 h-[22px] w-[78px] -translate-x-1/2 rounded-full bg-ink" />
            {live && step === 0 && <Share key={k} />}
            {live && step === 1 && <Read key={k} />}
            {live && step === 2 && <Verdict key={k} />}
            {!live && <Share key="still" still />}
          </div>
        </div>
      </div>

      {/* Numbered steps, filling up like a timer */}
      <div className="mx-auto mt-5 grid max-w-[400px] grid-cols-3 gap-2">
        {l.stepTabs.map((label, i) => {
          const on = i === step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => go(i)}
              className={`relative overflow-hidden rounded-2xl border px-2 py-2.5 text-left transition-colors duration-300 ${on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink/30"}`}
            >
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold ${on ? "bg-accent text-white" : "bg-soft text-muted"}`}>{i + 1}</span>
              <span className="mt-1 block truncate text-[14px] font-semibold">{label}</span>
              {on && live && (
                <span
                  key={k}
                  aria-hidden
                  className="absolute bottom-0 left-0 h-[3px] bg-accent"
                  style={{ animation: `demo-progress ${STEP_MS[i]}ms linear forwards` }}
                />
              )}
            </button>
          );
        })}
      </div>

      <style>{DEMO_CSS}</style>
    </div>
  );
}

// ---------- step 1: the export is shared to Rayan ----------

function Share({ still = false }: { still?: boolean }) {
  const { t, num } = useI18n();
  const l = t.landing;
  const count = useCountUp(still ? 0 : 1498, 1500, 2700);
  const apps = [
    { name: "Messages", bg: "#34c759", glyph: "💬" },
    { name: "Mail", bg: "#1a8cff", glyph: "✉️" },
    { name: "Rayan", rayan: true },
    { name: "Notes", bg: "#ffd60a", glyph: "📝" },
  ];
  return (
    <div className={`absolute inset-0 bg-chat ${still ? "demo-still" : ""}`}>
      {/* The chat behind, dimmed while the share sheet is up */}
      <div className="flex flex-col gap-1.5 px-3 pt-12">
        {l.chat.slice(0, 7).map((m, i) => (
          <div key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-2.5 py-1 text-[12px] shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${m.me ? "rounded-tr-md bg-bubble-me" : "rounded-tl-md bg-white"}`}>{m.text}</div>
          </div>
        ))}
      </div>
      <div className="share-dim absolute inset-0 bg-black/35" />

      <div className="share-sheet absolute inset-x-0 bottom-0 rounded-t-[26px] bg-[#f2f2f7] px-3 pb-5 pt-2">
        <div className="mx-auto h-1 w-9 rounded-full bg-black/20" />
        <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-white p-2.5">
          <WhatsAppIcon className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold">{l.fileName}</p>
            <p className="text-[11px] text-muted">{l.fileKind}</p>
          </div>
        </div>
        <p className="mt-3 px-1 text-[11px] font-medium text-muted">{l.shareTo}</p>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {apps.map((a) => (
            <div key={a.name} className="flex flex-col items-center gap-1">
              <span className={`relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-[14px] text-xl ${a.rayan ? "share-target" : ""}`} style={{ background: a.bg ?? "#fff" }}>
                {a.rayan ? <Image src="/rayan/avatar.webp" alt="" width={48} height={48} className="h-full w-full object-cover" /> : a.glyph}
                {a.rayan && <span className="share-tap absolute inset-0 rounded-[14px] bg-white/70" />}
              </span>
              <span className={`text-[10px] ${a.rayan ? "font-semibold" : "text-muted"}`}>{a.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Rayan receives it */}
      <div className="share-land absolute inset-0 flex flex-col items-center justify-center bg-white">
        <span className="relative flex h-[120px] w-[120px] items-center justify-center">
          <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="60" cy="60" r="54" fill="none" stroke="#f1ece8" strokeWidth="7" />
            <circle className="share-ring" cx="60" cy="60" r="54" fill="none" stroke="#ff5a1f" strokeWidth="7" strokeLinecap="round" pathLength={1} />
          </svg>
          <Image src="/rayan/avatar.webp" alt="" width={88} height={88} className="h-[88px] w-[88px] rounded-full object-cover" />
        </span>
        <p className="mt-4 text-[22px] font-extrabold tabular-nums tracking-tight">{num(count)}</p>
        <p className="text-[12px] text-muted">{l.readCount("").trim()}</p>
        <div className="mt-4 flex gap-1.5">
          <WhatsAppIcon className="h-6 w-6" />
          <InstagramIcon className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
}

// ---------- step 2: Rayan reads, magnifier in hand ----------

function Read() {
  const { t, num } = useI18n();
  const l = t.landing;
  const read = useCountUp(1498, 5200, 200);
  return (
    <div className="absolute inset-0 bg-chat">
      <div className="absolute inset-x-0 top-0 z-20 flex items-center gap-2 border-b border-black/5 bg-white/90 px-3 pb-2 pt-9 backdrop-blur">
        <Image src="/rayan/avatar.webp" alt="" width={28} height={28} className="h-7 w-7 rounded-full object-cover" />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold leading-tight">Rayan</p>
          <p className="text-[10px] leading-tight text-accent">{l.thinking}…</p>
        </div>
        <span className="text-[11px] font-semibold tabular-nums text-muted">
          {num(read)} / {num(1498)}
        </span>
      </div>

      <div className="read-scroll flex flex-col gap-1.5 px-3 pt-[84px]">
        {[...l.chat, ...l.chat].map((m, i) => {
          const key = i === l.highlight;
          return (
            <div key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
              <div className={`relative max-w-[80%] rounded-2xl px-2.5 py-1 text-[12.5px] leading-snug shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${m.me ? "rounded-tr-md bg-bubble-me" : "rounded-tl-md bg-white"}`}>
                {key && <span aria-hidden className="read-marker absolute inset-x-1.5 bottom-1 top-[45%] rounded-sm bg-accent/30" />}
                <span className="relative">{m.text}</span>
                {key && (
                  <span className="read-tag absolute -top-5 left-1 whitespace-nowrap rounded-full bg-accent px-2 py-[2px] text-[9.5px] font-bold uppercase tracking-wide text-white shadow">
                    ✦ {l.keyMoment}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* The magnifier sweeps the thread, then settles on the key message */}
      <div aria-hidden className="read-lens pointer-events-none absolute left-0 top-0 z-10">
        <span className="block h-[74px] w-[74px] rounded-full border-[4px] border-ink bg-white/25 shadow-[0_8px_20px_-6px_rgba(0,0,0,0.35),inset_0_0_0_2px_rgba(255,255,255,0.7)] backdrop-blur-[0.5px] [background-image:radial-gradient(circle_at_30%_28%,rgba(255,255,255,0.9),transparent_32%)]" />
        <span className="absolute left-[60px] top-[60px] block h-[30px] w-[9px] origin-top -rotate-45 rounded-full bg-ink" />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-chat to-transparent" />
    </div>
  );
}

// ---------- step 3: the verdict ----------

function useTyped(text: string, startMs: number, speed = 36) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    const timer = setTimeout(() => {
      interval = setInterval(() => setShown((n) => (n >= text.length ? n : n + 1)), speed);
    }, startMs);
    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
    };
  }, [text, startMs, speed]);
  return text.slice(0, shown);
}

function Verdict() {
  const { t } = useI18n();
  const l = t.landing;
  const title = useTyped(l.reportTitle, 300);
  return (
    <div className="absolute inset-0 bg-[#faf7f2]">
      <div className="verdict-sheet h-full px-4 pt-11">
        <p className="text-[9px] font-bold tracking-[0.25em] text-accent">RAYAN · {t.report.kicker.toUpperCase()}</p>
        <h3 className="mt-1.5 min-h-[2.3em] font-serif text-[1.45rem] leading-[1.08]">
          {title}
          {title.length < l.reportTitle.length && <span className="demo-caret ml-0.5 inline-block h-[0.85em] w-[2px] translate-y-[2px] bg-ink" />}
        </h3>

        {/* Who texts first */}
        <div className="verdict-rise mt-3 rounded-2xl bg-white p-3 shadow-[0_6px_20px_-12px_rgba(0,0,0,0.25)]" style={{ animationDelay: "1500ms" }}>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{l.firstWriter}</p>
          {[
            { who: l.other, pct: 62, color: "#20b8a6" },
            { who: l.me, pct: 38, color: "#ff5a1f" },
          ].map((r, i) => (
            <div key={r.who} className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
              <span className="w-10 truncate">{r.who}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-soft">
                <span className="verdict-bar block h-full rounded-full" style={{ width: `${r.pct}%`, background: r.color, animationDelay: `${1800 + i * 200}ms` }} />
              </span>
              <span className="w-8 text-right tabular-nums">{r.pct}%</span>
            </div>
          ))}
        </div>

        {/* The quote */}
        <div className="verdict-pop mt-3 flex" style={{ animationDelay: "2700ms" }}>
          <div className="max-w-[85%] rounded-2xl rounded-tl-md bg-chat px-3 py-1.5 text-[12.5px]">
            <p className="text-[10px] font-semibold text-[#20b8a6]">{l.other}</p>
            {l.chat[l.highlight].text}
          </div>
        </div>

        {/* Stamp + verdict line */}
        <div className="relative mt-5">
          <span className="verdict-stamp absolute -top-3 right-0 rounded-lg border-[3px] border-accent px-2 py-0.5 text-[13px] font-black uppercase tracking-[0.2em] text-accent">
            {l.verdict}
          </span>
          <p className="verdict-rise pr-2 pt-6 font-serif text-[1.15rem] italic leading-snug" style={{ animationDelay: "3900ms" }}>
            {l.verdictLine}
          </p>
        </div>
      </div>
    </div>
  );
}

// ---------- shared ----------

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="WhatsApp" role="img">
      <rect width="48" height="48" rx="12" fill="#25D366" />
      <path
        fill="#fff"
        d="M24 10.5c-7.5 0-13.5 6-13.5 13.4 0 2.4.6 4.7 1.8 6.7L10.4 37.5l7.1-1.9c1.9 1.1 4.1 1.6 6.4 1.6h.1c7.4 0 13.5-6 13.5-13.4S31.4 10.5 24 10.5Zm0 24.4c-2 0-4-.5-5.7-1.6l-.4-.2-4.2 1.1 1.1-4.1-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9 0-6.1 5-11.1 11.2-11.1 3 0 5.8 1.2 7.9 3.3 2.1 2.1 3.3 4.9 3.3 7.9 0 6.1-5 11-11.1 11Zm6.1-8.3c-.3-.2-2-1-2.3-1.1-.3-.1-.5-.2-.8.2-.2.3-.9 1.1-1.1 1.3-.2.2-.4.3-.7.1-.3-.2-1.4-.5-2.7-1.7-1-.9-1.7-2-1.9-2.3-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6l-1-2.5c-.3-.7-.5-.6-.8-.6h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.2 1.4 3.4c.2.2 2.3 3.6 5.7 5 .8.3 1.4.5 1.9.7.8.3 1.5.2 2.1.1.6-.1 2-.8 2.2-1.6.3-.8.3-1.5.2-1.6-.1-.2-.3-.3-.6-.4Z"
      />
    </svg>
  );
}

/** Instagram's glyph on its gradient, drawn here so no external asset is needed */
export function InstagramIcon({ className }: { className?: string }) {
  const id = "ig-grad";
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Instagram" role="img">
      <defs>
        <radialGradient id={id} cx="0.3" cy="1.07" r="1.3">
          <stop offset="0" stopColor="#fdf497" />
          <stop offset="0.08" stopColor="#fdf497" />
          <stop offset="0.45" stopColor="#fd5949" />
          <stop offset="0.6" stopColor="#d6249f" />
          <stop offset="0.9" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill={`url(#${id})`} />
      <rect x="11" y="11" width="26" height="26" rx="8" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="24" cy="24" r="6.2" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="31.6" cy="16.4" r="1.9" fill="#fff" />
    </svg>
  );
}

const DEMO_CSS = `
@keyframes demo-progress { from { width: 0 } to { width: 100% } }
.demo-caret { animation: demo-caret .8s steps(1) infinite }
@keyframes demo-caret { 50% { opacity: 0 } }

/* step 1 */
.share-dim { animation: share-dim 4.6s ease both }
@keyframes share-dim { 0%, 8% { opacity: 0 } 16%, 100% { opacity: 1 } }
.share-sheet { animation: share-sheet 4.6s cubic-bezier(.2,.9,.25,1) both }
@keyframes share-sheet { 0%, 8% { transform: translateY(105%) } 20%, 46% { transform: none } 56%, 100% { transform: translateY(105%) } }
.share-target { animation: share-target 4.6s ease both }
@keyframes share-target { 0%, 26% { box-shadow: 0 0 0 0 rgba(255,90,31,0) } 32%, 44% { box-shadow: 0 0 0 4px rgba(255,90,31,.9) } 100% { box-shadow: 0 0 0 4px rgba(255,90,31,.9) } }
.share-tap { opacity: 0; animation: share-tap 4.6s ease both }
@keyframes share-tap { 0%, 38% { opacity: 0; transform: scale(.4) } 41% { opacity: 1; transform: scale(1) } 48%, 100% { opacity: 0; transform: scale(1.2) } }
.share-land { animation: share-land 4.6s cubic-bezier(.2,.9,.3,1) both }
@keyframes share-land { 0%, 52% { opacity: 0; transform: scale(1.08) } 60%, 100% { opacity: 1; transform: none } }
.share-ring { stroke-dasharray: 1; stroke-dashoffset: 1; animation: share-ring 4.6s cubic-bezier(.4,0,.2,1) both }
@keyframes share-ring { 0%, 58% { stroke-dashoffset: 1 } 92%, 100% { stroke-dashoffset: 0 } }
.demo-still .share-dim, .demo-still .share-sheet, .demo-still .share-land, .demo-still .share-tap, .demo-still .share-target { animation: none }
.demo-still .share-dim { opacity: 1 }
.demo-still .share-land { opacity: 0 }

/* step 2 */
.read-scroll { animation: read-scroll 5.6s cubic-bezier(.45,0,.55,1) both }
@keyframes read-scroll { 0%, 10% { transform: none } 40%, 100% { transform: translateY(-36px) } }
.read-lens { animation: read-lens 5.6s cubic-bezier(.45,0,.4,1) both }
@keyframes read-lens {
  0%   { transform: translate(150px, 360px) scale(.6); opacity: 0 }
  8%   { transform: translate(140px, 330px) scale(1); opacity: 1 }
  22%  { transform: translate(20px, 250px) }
  34%  { transform: translate(140px, 170px) }
  44%  { transform: translate(62px, 166px) rotate(-6deg) }
  50%  { transform: translate(62px, 166px) scale(1.12) }
  56%, 100% { transform: translate(62px, 166px) scale(1) }
}
.read-marker { transform-origin: left; animation: read-marker .6s cubic-bezier(.3,0,.2,1) 2.9s both }
@keyframes read-marker { from { transform: scaleX(0) } to { transform: scaleX(1) } }
.read-tag { animation: read-tag .55s cubic-bezier(.2,1.6,.4,1) 3.3s both }
@keyframes read-tag { from { opacity: 0; transform: translateY(8px) scale(.5) rotate(-8deg) } to { opacity: 1; transform: rotate(-3deg) } }

/* step 3 */
.verdict-sheet { animation: verdict-sheet 6.6s cubic-bezier(.5,0,.4,1) both }
@keyframes verdict-sheet { 0% { opacity: 0; transform: translateY(24px) } 6% { opacity: 1; transform: none } 70% { transform: none } 100% { transform: translateY(-40px) } }
.verdict-rise { animation: verdict-rise .6s cubic-bezier(.2,.9,.3,1) both }
@keyframes verdict-rise { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
.verdict-bar { transform-origin: left; animation: verdict-bar .9s cubic-bezier(.2,.9,.3,1) both }
@keyframes verdict-bar { from { transform: scaleX(0) } to { transform: scaleX(1) } }
.verdict-pop { animation: verdict-pop .5s cubic-bezier(.2,1.5,.4,1) both }
@keyframes verdict-pop { from { opacity: 0; transform: scale(.7) } to { opacity: 1; transform: none } }
.verdict-stamp { animation: verdict-stamp .45s cubic-bezier(.2,1.2,.3,1) 3.4s both }
@keyframes verdict-stamp { from { opacity: 0; transform: scale(2.6) rotate(-24deg) } to { opacity: 1; transform: rotate(-8deg) } }

@media (prefers-reduced-motion: reduce) {
  .read-lens, .demo-caret { animation: none !important }
}
`;
