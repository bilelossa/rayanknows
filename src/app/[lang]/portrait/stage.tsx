"use client";

import { RayanClip } from "@/app/components/rayan-clip";
import { useI18n } from "@/i18n/client";

// Portrait hero: the people of your life (mum, partner, ex, friends) around Rayan, each with a line of
// their chat; dashed threads carry them to him while he reads, then "your portrait" rises underneath.

const SPOTS = [
  { emoji: "👩", x: "left-0", y: "top-[18px]", color: "#e1306c", tilt: -5, line: "M 92 64 C 140 90, 160 120, 186 150" },
  { emoji: "❤️", x: "right-0", y: "top-[6px]", color: "#8b5cf6", tilt: 4, line: "M 288 52 C 250 80, 230 115, 214 150" },
  { emoji: "💔", x: "left-[6px]", y: "top-[196px]", color: "#20b8a6", tilt: 3, line: "M 96 214 C 135 205, 160 195, 182 186" },
  { emoji: "🍻", x: "right-[2px]", y: "top-[204px]", color: "#f59e0b", tilt: -4, line: "M 292 222 C 255 210, 235 196, 218 186" },
];

export function PortraitStage() {
  const { t } = useI18n();
  const p = t.portrait;
  return (
    <div className="relative mx-auto h-[330px] w-full max-w-[380px] select-none">
      <div aria-hidden className="absolute left-1/2 top-[46%] h-[280px] w-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,90,31,0.28),rgba(255,138,79,0.1)_45%,transparent_70%)]" />

      {/* Threads from each person to Rayan */}
      <svg viewBox="0 0 380 330" className="absolute inset-0 h-full w-full" aria-hidden>
        {SPOTS.map((s, i) => (
          <path
            key={i}
            d={s.line}
            fill="none"
            stroke={s.color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="4 7"
            className="pt-thread"
            style={{ animationDelay: `${700 + i * 260}ms` }}
          />
        ))}
      </svg>

      {/* Rayan reading, in the middle */}
      <div className="pt-rayan absolute left-1/2 top-[86px] h-[150px] w-[150px] -translate-x-1/2 overflow-hidden rounded-full bg-[#fff1e8] ring-4 ring-white shadow-[0_20px_40px_-18px_rgba(255,90,31,0.7)]">
        <RayanClip clip="surprise" loop className="absolute left-1/2 top-[-60px] h-[372px] w-[210px] -translate-x-1/2" />
      </div>

      {/* The people */}
      {SPOTS.map((s, i) => (
        <div key={i} className={`absolute ${s.x} ${s.y} z-10`}>
          <div className="pt-pop" style={{ animationDelay: `${300 + i * 260}ms`, ["--tilt" as string]: `${s.tilt}deg` }}>
            <div className="pt-float w-[118px] rounded-2xl bg-white p-2 shadow-[0_12px_28px_-14px_rgba(0,0,0,0.4)] ring-1 ring-black/5" style={{ animationDelay: `${i * 400}ms` }}>
              <p className="flex items-center gap-1.5 text-[12px] font-bold">
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[11px]" style={{ background: `${s.color}22` }}>
                  {s.emoji}
                </span>
                {p.people[i]}
              </p>
              <p className="mt-1 truncate rounded-xl rounded-tl-sm bg-soft px-2 py-1 text-[11px] leading-snug">{p.bubbles[i]}</p>
            </div>
          </div>
        </div>
      ))}

      {/* What comes out of it */}
      <div className="absolute bottom-0 left-1/2 z-20 -translate-x-1/2">
        <div className="pt-rise flex items-center gap-2 whitespace-nowrap rounded-full bg-ink py-2 pl-2.5 pr-4 text-[14px] font-semibold text-white shadow-[0_14px_30px_-10px_rgba(0,0,0,0.5)]">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[12px]">✦</span>
          {p.stagePill}
        </div>
      </div>

      <style>{`
        .pt-pop { animation: pt-pop .7s cubic-bezier(.2,1.6,.4,1) both }
        @keyframes pt-pop { from { opacity: 0; transform: scale(.4) rotate(calc(var(--tilt) * -3)) } to { opacity: 1; transform: rotate(var(--tilt)) } }
        .pt-float { animation: pt-float 4.2s ease-in-out infinite }
        @keyframes pt-float { 50% { transform: translateY(-6px) } }
        .pt-thread { opacity: 0; animation: pt-thread-in .5s ease both, pt-thread-run 1.2s linear infinite }
        @keyframes pt-thread-in { to { opacity: .8 } }
        @keyframes pt-thread-run { to { stroke-dashoffset: -22 } }
        .pt-rayan { animation: pt-rayan .9s cubic-bezier(.2,1.2,.3,1) both }
        @keyframes pt-rayan { from { opacity: 0; transform: translateY(30px) scale(.8) } to { opacity: 1; transform: none } }
        .pt-rise { animation: pt-rise .7s cubic-bezier(.2,1.3,.4,1) 1.9s both }
        @keyframes pt-rise { from { opacity: 0; transform: translateY(20px) scale(.9) } }
        @media (prefers-reduced-motion: reduce) { .pt-pop, .pt-float, .pt-thread, .pt-rayan, .pt-rise { animation: none; opacity: 1 } }
      `}</style>
    </div>
  );
}

/** "Voilà qui tu es." with the key words underlined by an orange marker stroke */
export function PortraitTitle() {
  const { t } = useI18n();
  const [first, second] = t.portrait.title;
  const mark = t.portrait.titleMark;
  const at = second.indexOf(mark);
  return (
    <h1 className="home-rise mt-5 text-balance font-serif text-[2.6rem] leading-[1.04] sm:text-[3.4rem]" style={{ animationDelay: "120ms" }}>
      {first}
      <br />
      {at < 0 ? (
        second
      ) : (
        <>
          {second.slice(0, at)}
          <span className="whitespace-nowrap">
            <span className="relative inline-block italic">
              <span className="relative z-10">{mark}</span>
              <svg aria-hidden viewBox="0 0 200 24" preserveAspectRatio="none" className="absolute -bottom-[0.06em] left-[-3%] z-0 h-[0.4em] w-[106%]">
                <path className="pt-stroke" d="M4 16 C 50 6, 120 4, 196 12" fill="none" stroke="#ff5a1f" strokeWidth="9" strokeLinecap="round" pathLength={1} />
              </svg>
            </span>
            {second.slice(at + mark.length)}
          </span>
        </>
      )}
      <style>{`
        .pt-stroke { stroke-dasharray: 1; stroke-dashoffset: 1; animation: pt-stroke .7s cubic-bezier(.6,0,.2,1) 1s forwards }
        @keyframes pt-stroke { to { stroke-dashoffset: 0 } }
        @media (prefers-reduced-motion: reduce) { .pt-stroke { animation: none; stroke-dashoffset: 0 } }
      `}</style>
    </h1>
  );
}
