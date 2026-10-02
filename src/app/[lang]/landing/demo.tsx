"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";

// "See how it works": a 3-step animated walkthrough (drop the export, Rayan reads it, the
// report writes itself). Starts by itself when it scrolls into view, replays on demand.

const STEP_MS = [3800, 6200, 6800];
type Phase = "idle" | 0 | 1 | 2 | "done";

export function Demo() {
  const { t } = useI18n();
  const l = t.landing;
  const [phase, setPhase] = useState<Phase>("idle");
  const [run, setRun] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const autoplayed = useRef(false);

  // Autoplay once, when at least half of the card is on screen
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !autoplayed.current) {
          autoplayed.current = true;
          setPhase(0);
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (typeof phase !== "number") return;
    const timer = setTimeout(() => setPhase(phase === 2 ? "done" : ((phase + 1) as Phase)), STEP_MS[phase]);
    return () => clearTimeout(timer);
  }, [phase, run]);

  const play = () => {
    autoplayed.current = true;
    setRun((r) => r + 1);
    setPhase(0);
  };
  const step = typeof phase === "number" ? phase : phase === "done" ? 2 : 0;

  return (
    <div ref={root} className="relative overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_30px_80px_-30px_rgba(0,0,0,0.25)]">
      {/* Step label + story-style progress */}
      <div className="px-5 pt-5">
        <div className="flex gap-1.5">
          {STEP_MS.map((ms, i) => (
            <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-soft">
              <div
                key={`${run}-${i}-${phase}`}
                className="h-full rounded-full bg-ink"
                style={{
                  width: phase === "done" || (typeof phase === "number" && i < phase) ? "100%" : "0%",
                  animation: phase === i ? `demo-progress ${ms}ms linear forwards` : undefined,
                }}
              />
            </div>
          ))}
        </div>
        <p key={`label-${step}-${run}`} className="demo-fade mt-4 text-[15px] font-semibold">
          {l.steps[step]}
        </p>
      </div>

      <div className="relative mx-5 mb-5 mt-3 h-[380px] overflow-hidden rounded-2xl sm:h-[420px]">
        {phase === "idle" && <Idle />}
        {phase === 0 && <Upload key={`u${run}`} />}
        {phase === 1 && <Reading key={`r${run}`} />}
        {(phase === 2 || phase === "done") && <Writing key={`w${run}`} frozen={phase === "done"} />}

        {(phase === "idle" || phase === "done") && (
          <div className={`absolute inset-0 flex items-center justify-center ${phase === "done" ? "bg-white/55 backdrop-blur-[2px] demo-fade" : ""}`}>
            <button
              type="button"
              onClick={play}
              className="group flex items-center gap-2.5 rounded-full border border-line bg-white px-5 py-3 text-[15px] font-medium shadow-[0_10px_30px_-10px_rgba(0,0,0,0.3)] transition hover:scale-[1.03] active:scale-[0.98]"
            >
              {phase === "idle" ? (
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
                  <path d="M4 2.5v11l9.5-5.5z" fill="currentColor" />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" className="h-4 w-4 transition-transform duration-500 group-hover:-rotate-180" aria-hidden>
                  <path d="M3 8a5 5 0 1 0 1.5-3.5M3 2.5v3h3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              {phase === "idle" ? l.play : l.replay}
            </button>
          </div>
        )}
      </div>

      <style>{DEMO_CSS}</style>
    </div>
  );
}

// ---------- idle ----------

function Idle() {
  const { t } = useI18n();
  return (
    <div className="flex h-full flex-col items-center justify-end pb-10">
      <p className="text-sm text-muted">{t.landing.compatible}</p>
      <div className="mt-2 flex gap-2">
        <WhatsAppIcon className="h-8 w-8" />
        <InstagramIcon className="h-8 w-8" />
      </div>
    </div>
  );
}

// ---------- step 1: the export drops in ----------

function Upload() {
  const { t, num } = useI18n();
  const [count, setCount] = useState(0);
  useEffect(() => {
    const start = performance.now() + 1500;
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 1900));
      setCount(Math.round(1498 * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="demo-zone absolute inset-0 rounded-2xl border-2 border-dashed border-[#c9d6ea] bg-[#f7f9fc]">
      {/* Rising water, with a wave on top */}
      <div className="demo-fill absolute inset-x-0 bottom-0 bg-gradient-to-b from-[#dbe8fd] to-[#c7dbfb]">
        <svg viewBox="0 0 400 20" preserveAspectRatio="none" className="demo-wave absolute -top-[14px] left-0 h-4 w-[200%]" aria-hidden>
          <path d="M0 10 Q 25 0 50 10 T 100 10 T 150 10 T 200 10 T 250 10 T 300 10 T 350 10 T 400 10 V20 H0 Z" fill="#dbe8fd" />
        </svg>
      </div>

      {[
        { icon: <WhatsAppIcon className="h-10 w-10 shrink-0" />, name: t.landing.fileName, kind: t.landing.fileKind, cls: "demo-file", x: "-62%", r: -4 },
        { icon: <InstagramIcon className="h-10 w-10 shrink-0" />, name: t.landing.instaFileName, kind: t.landing.instaFileKind, cls: "demo-file demo-file-2", x: "-38%", r: 4 },
      ].map((f) => (
        <div
          key={f.name}
          className={`${f.cls} absolute left-1/2 top-1/2 flex w-[220px] items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.35)]`}
          style={{ ["--x" as string]: f.x, ["--r" as string]: `${f.r}deg` } as React.CSSProperties}
        >
          {f.icon}
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold">{f.name}</p>
            <p className="text-xs text-muted">{f.kind}</p>
          </div>
        </div>
      ))}

      <div className="demo-counter absolute inset-0 flex flex-col items-center justify-center">
        <span className="demo-spin h-9 w-9 rounded-full border-[3px] border-[#4f8ff7]/25 border-t-[#4f8ff7]" />
        <p className="mt-4 text-[15px] font-semibold tabular-nums text-[#1d3f7a]">{t.landing.readCount(num(count))}</p>
      </div>
    </div>
  );
}

// ---------- step 2: Rayan reads ----------

function Reading() {
  const { t } = useI18n();
  const l = t.landing;
  const thread = [...l.chat, ...l.chat];
  return (
    <div className="absolute inset-0 rounded-2xl bg-chat">
      <div className="demo-scroll flex flex-col gap-1.5 px-3 pt-4">
        {thread.map((m, i) => {
          const marked = i % l.chat.length === l.highlight;
          return (
            <div key={i} className={`flex ${m.me ? "justify-end" : "justify-start"}`}>
              <div
                className={`relative max-w-[78%] rounded-2xl px-3 py-1.5 text-[14px] leading-snug shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
                  m.me ? "rounded-tr-md bg-bubble-me" : "rounded-tl-md bg-white"
                }`}
              >
                {!m.me && (i === 0 || thread[i - 1].me) && <p className="text-[12px] font-semibold text-[#20b8a6]">{l.other}</p>}
                <span className="relative">
                  {marked && <span aria-hidden className="demo-marker absolute -inset-x-1 inset-y-0 -z-0 rounded bg-[#ffe27a]" />}
                  <span className="relative">{m.text}</span>
                </span>
                {marked && (
                  <span aria-hidden className="demo-sticker absolute -right-3 -top-3 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm text-white shadow">
                    ✦
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Scanner */}
      <div aria-hidden className="demo-scan pointer-events-none absolute inset-x-0 top-0 h-16">
        <div className="absolute inset-x-0 bottom-0 h-full bg-gradient-to-b from-transparent to-[#4f8ff7]/15" />
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#4f8ff7] shadow-[0_0_18px_4px_rgba(79,143,247,0.55)]" />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-chat to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-chat to-transparent" />

      <div className="demo-pill absolute bottom-4 left-1/2 flex items-center gap-2 rounded-full border border-line bg-white py-1.5 pl-1.5 pr-5 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.35)]">
        <Image src="/rayan/avatar.webp" alt="" width={28} height={28} className="h-7 w-7 rounded-full object-cover" />
        <span className="whitespace-nowrap text-[14px] font-medium">{l.thinking}</span>
        <span className="flex gap-[3px]" aria-hidden>
          {[0, 1, 2].map((d) => (
            <span key={d} className="demo-dot h-1.5 w-1.5 rounded-full bg-ink/60" style={{ animationDelay: `${d * 150}ms` }} />
          ))}
        </span>
      </div>
    </div>
  );
}

// ---------- step 3: the report writes itself ----------

function useTyped(text: string, startMs: number, speed = 38) {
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

function Writing({ frozen }: { frozen: boolean }) {
  const { t } = useI18n();
  const l = t.landing;
  const title = useTyped(l.reportTitle, 350, 34);
  const quote = l.chat[l.highlight].text;
  return (
    <div className="absolute inset-0 rounded-2xl bg-soft p-3">
      <div className={`demo-sheet h-full overflow-hidden rounded-xl bg-white px-5 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.18)] ${frozen ? "" : ""}`}>
        <div className="demo-report pt-6">
          <p className="text-[10px] font-semibold tracking-[0.25em] text-accent">RAYAN · {t.report.kicker.toUpperCase()}</p>
          <h3 className="mt-2 min-h-[2.6em] font-serif text-[1.55rem] leading-[1.1]">
            {title}
            {title.length < l.reportTitle.length && <span className="demo-caret ml-0.5 inline-block h-[0.9em] w-[2px] translate-y-[2px] bg-ink" />}
          </h3>
          <Lines from={1500} widths={[96, 100, 88, 72]} />
          <Chapter n={1} title={l.chapters[0]} at={2300} label={l.chapterLabel} />
          <Lines from={2700} widths={[100, 92, 97, 60]} />
          <div className="demo-pop mt-3 flex justify-start" style={{ animationDelay: "3300ms" }}>
            <div className="max-w-[80%] rounded-2xl rounded-tl-md bg-chat px-3 py-1.5 text-[13px]">
              <p className="text-[11px] font-semibold text-[#20b8a6]">{l.other}</p>
              {quote}
            </div>
          </div>
          <Chapter n={2} title={l.chapters[1]} at={3900} label={l.chapterLabel} />
          <Lines from={4300} widths={[94, 100, 85, 98, 70]} />
          <Chapter n={3} title={l.chapters[2]} at={5300} label={l.chapterLabel} />
          <Lines from={5600} widths={[100, 90, 66]} />
        </div>
      </div>
    </div>
  );
}

function Chapter({ n, title, at, label }: { n: number; title: string; at: number; label: string }) {
  return (
    <div className="demo-rise mt-5 border-t border-line pt-4" style={{ animationDelay: `${at}ms` }}>
      <p className="text-[9px] font-semibold tracking-[0.25em] text-accent">
        {label.toUpperCase()} {n}
      </p>
      <p className="mt-1 font-serif text-[1.15rem] leading-tight">{title}</p>
    </div>
  );
}

function Lines({ from, widths }: { from: number; widths: number[] }) {
  return (
    <div className="mt-3 flex flex-col gap-[7px]">
      {widths.map((w, i) => (
        <span key={i} className="block h-[7px] overflow-hidden rounded-full">
          <span className="demo-line block h-full rounded-full bg-[#e7e7ea]" style={{ width: `${w}%`, animationDelay: `${from + i * 110}ms` }} />
        </span>
      ))}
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
.demo-fade { animation: demo-fade .5s ease both }
@keyframes demo-fade { from { opacity: 0 } to { opacity: 1 } }

.demo-file { animation: demo-drop 3.8s cubic-bezier(.2,.9,.3,1.15) both }
.demo-file-2 { animation-name: demo-drop-2 }
/* WhatsApp lands first, Instagram right after on top of it, then both are swallowed */
@keyframes demo-drop {
  0%   { transform: translate(var(--x), -260%) rotate(-10deg) scale(.92); opacity: 0 }
  8%   { opacity: 1 }
  24%  { transform: translate(var(--x), -95%) rotate(var(--r)) scale(1); opacity: 1 }
  38%  { transform: translate(var(--x), -95%) rotate(var(--r)) scale(.97) }
  46%  { transform: translate(-50%, -40%) scale(.5); opacity: 0 }
  100% { transform: translate(-50%, -40%) scale(.5); opacity: 0 }
}
@keyframes demo-drop-2 {
  0%, 10% { transform: translate(var(--x), -260%) rotate(12deg) scale(.92); opacity: 0 }
  16%  { opacity: 1 }
  32%  { transform: translate(var(--x), -5%) rotate(var(--r)) scale(1); opacity: 1 }
  38%  { transform: translate(var(--x), -5%) rotate(var(--r)) scale(.97) }
  46%  { transform: translate(-50%, -40%) scale(.5); opacity: 0 }
  100% { transform: translate(-50%, -40%) scale(.5); opacity: 0 }
}
.demo-zone { animation: demo-zone 3.8s ease both }
@keyframes demo-zone {
  0%, 36% { border-color: #c9d6ea }
  42%, 100% { border-color: #4f8ff7; border-style: solid }
}
.demo-fill { animation: demo-fill 3.8s cubic-bezier(.45,0,.2,1) both }
@keyframes demo-fill { 0%, 40% { height: 0 } 90%, 100% { height: 100% } }
.demo-wave { animation: demo-wave 1.4s linear infinite }
@keyframes demo-wave { from { transform: translateX(0) } to { transform: translateX(-50%) } }
.demo-counter { animation: demo-counter 3.8s ease both }
@keyframes demo-counter { 0%, 40% { opacity: 0; transform: scale(.9) } 48%, 100% { opacity: 1; transform: none } }
.demo-spin { animation: demo-spin .9s linear infinite }
@keyframes demo-spin { to { transform: rotate(360deg) } }

.demo-scroll { animation: demo-scroll 6.2s cubic-bezier(.4,0,.6,1) both }
@keyframes demo-scroll { from { transform: translateY(8%) } to { transform: translateY(-46%) } }
.demo-scan { animation: demo-scan 2.1s cubic-bezier(.45,0,.55,1) infinite alternate }
@keyframes demo-scan { from { transform: translateY(-40px) } to { transform: translateY(330px) } }
.demo-marker { transform-origin: left; animation: demo-marker .7s cubic-bezier(.3,0,.2,1) 2.3s both; opacity: .9 }
@keyframes demo-marker { from { transform: scaleX(0) } to { transform: scaleX(1) } }
.demo-sticker { animation: demo-sticker .5s cubic-bezier(.2,1.6,.4,1) 2.9s both }
@keyframes demo-sticker { from { transform: scale(0) rotate(-40deg) } to { transform: scale(1) rotate(0) } }
.demo-pill { animation: demo-pill .6s cubic-bezier(.2,1.2,.3,1) .3s both }
@keyframes demo-pill { from { opacity: 0; transform: translate(-50%, 20px) } to { opacity: 1; transform: translate(-50%, 0) } }
.demo-dot { animation: demo-dot 1s ease-in-out infinite }
@keyframes demo-dot { 0%, 60%, 100% { transform: none; opacity: .5 } 30% { transform: translateY(-4px); opacity: 1 } }

.demo-sheet { animation: demo-sheet .7s cubic-bezier(.2,.9,.3,1) both }
@keyframes demo-sheet { from { opacity: 0; transform: translateY(26px) scale(.98) } to { opacity: 1; transform: none } }
.demo-report { animation: demo-report 6.8s cubic-bezier(.5,0,.5,1) both }
@keyframes demo-report { 0%, 55% { transform: translateY(0) } 100% { transform: translateY(-34%) } }
.demo-caret { animation: demo-caret .8s steps(1) infinite }
@keyframes demo-caret { 50% { opacity: 0 } }
.demo-line { transform-origin: left; animation: demo-line .55s cubic-bezier(.3,0,.2,1) both }
@keyframes demo-line { from { transform: scaleX(0) } to { transform: scaleX(1) } }
.demo-rise { animation: demo-rise .6s cubic-bezier(.2,.9,.3,1) both }
@keyframes demo-rise { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
.demo-pop { animation: demo-pop .5s cubic-bezier(.2,1.5,.4,1) both }
@keyframes demo-pop { from { opacity: 0; transform: scale(.7) } to { opacity: 1; transform: none } }

@media (prefers-reduced-motion: reduce) {
  .demo-scan, .demo-wave, .demo-dot, .demo-spin, .demo-caret { animation: none !important }
}
`;
