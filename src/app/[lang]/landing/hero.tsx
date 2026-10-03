"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCountUp } from "@/app/components/motion";
import { RayanClip } from "@/app/components/rayan-clip";
import { useI18n } from "@/i18n/client";
import { InstagramIcon, WhatsAppIcon } from "./demo";

// Hero stage: Rayan cut out under an orange spotlight, waving hello, while the chat he is
// reading floats around him (one bubble per beat), then the title with its marker stroke.

export function HeroStage() {
  const { t, num } = useI18n();
  const h = t.home;
  const read = useCountUp(1498, 1600, 1500);
  const [wave, setWave] = useState(0);

  return (
    <div className="hero-stage relative mx-auto h-[330px] w-full max-w-[400px] select-none sm:h-[360px]">
      {/* Spotlight, pulsing rings and dot grid */}
      <div
        aria-hidden
        className="absolute left-1/2 top-[46%] h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(255,90,31,0.32),rgba(255,138,79,0.14)_45%,transparent_70%)]"
      />
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          aria-hidden
          className="hero-ring absolute left-1/2 top-[46%] h-[220px] w-[220px] rounded-full border-2 border-accent/25"
          style={{ animationDelay: `${i * 1.1}s` }}
        />
      ))}
      <div
        aria-hidden
        className="absolute inset-0 [background-image:radial-gradient(#11111122_1px,transparent_1.4px)] [background-size:16px_16px] [mask-image:radial-gradient(circle_at_50%_45%,#000_20%,transparent_62%)]"
      />

      {/* Rayan, waist up; tapping him waves again */}
      <div className="absolute inset-x-0 bottom-0 flex justify-center">
        <button
          type="button"
          aria-label="Rayan"
          onClick={() => setWave((w) => w + 1)}
          className="hero-rayan relative h-[330px] w-[260px] overflow-hidden [mask-image:linear-gradient(#000_80%,transparent)] sm:h-[360px] sm:w-[280px]"
        >
          <RayanClip key={wave} clip="wink" className="absolute left-0 top-[46px] h-[461px] w-full sm:top-[44px] sm:h-[496px]" />
        </button>
      </div>

      {/* What he is reading, floating around him */}
      <Float className="left-0 top-[34px]" delay={500} drift={-1}>
        <div className="rounded-2xl rounded-tl-md bg-white px-3 py-2 text-left text-[14px] leading-snug shadow-[0_10px_28px_-12px_rgba(0,0,0,0.35)]">
          <p className="text-[11px] font-semibold text-[#20b8a6]">{t.landing.other}</p>
          {h.heroChat[0]}
        </div>
      </Float>
      <Float className="right-0 top-[66px] max-w-[40%]" delay={950} drift={1}>
        <div className="rounded-2xl rounded-tr-md bg-bubble-me px-3 py-2 text-left text-[14px] leading-snug shadow-[0_10px_28px_-12px_rgba(0,0,0,0.35)]">
          {h.heroChat[1]}
        </div>
      </Float>
      <Float className="right-[10px] top-[178px]" delay={1250} drift={-1} tilt={10}>
        <InstagramIcon className="h-11 w-11 drop-shadow-[0_8px_14px_rgba(225,48,108,0.35)]" />
      </Float>
      <Float className="left-[14px] top-[160px]" delay={1400} drift={1} tilt={-12}>
        <WhatsAppIcon className="h-11 w-11 drop-shadow-[0_8px_14px_rgba(37,211,102,0.35)]" />
      </Float>
      <Float className="bottom-[22px] left-1/2 -translate-x-1/2" delay={1500} drift={0}>
        <div className="flex items-center gap-2 whitespace-nowrap rounded-full bg-ink py-2 pl-2.5 pr-4 text-[14px] font-semibold text-white shadow-[0_14px_30px_-10px_rgba(0,0,0,0.5)]">
          <span className="hero-spark flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[12px]">✦</span>
          <span className="tabular-nums">{t.landing.readCount(num(read))}</span>
        </div>
      </Float>

      <style>{HERO_CSS}</style>
    </div>
  );
}

function Float({ className, delay, drift, tilt = 0, children }: { className: string; delay: number; drift: number; tilt?: number; children: React.ReactNode }) {
  return (
    <div className={`absolute z-10 ${className}`}>
      <div
        className="hero-pop"
        style={{
          animationDelay: `${delay}ms`,
          ["--tilt" as string]: `${tilt}deg`,
        }}
      >
        <div
          className="hero-float"
          style={{
            animationDelay: `${delay % 900}ms`,
            animationDuration: `${3.6 + Math.abs(drift) * 0.8}s`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** Title whose key word gets an orange marker stroke once the page has settled */
export function HeroTitle() {
  const { t } = useI18n();
  const [first, second] = t.home.title;
  const mark = t.home.titleMark;
  const at = second.indexOf(mark);
  return (
    <h1 className="home-rise mt-5 text-balance font-serif text-[2.6rem] leading-[1.04] sm:text-[3.6rem]" style={{ animationDelay: "120ms" }}>
      {first}
      <br />
      {at < 0 ? (
        second
      ) : (
        <>
          {second.slice(0, at)}
          {/* Mark and trailing punctuation stay on the same line */}
          <span className="whitespace-nowrap">
            <span className="hero-mark relative inline-block italic">
              <span className="relative z-10">{mark}</span>
              <svg aria-hidden viewBox="0 0 200 24" preserveAspectRatio="none" className="absolute -bottom-[0.06em] left-[-4%] z-0 h-[0.42em] w-[108%]">
                <path
                  className="hero-stroke"
                  d="M4 16 C 50 6, 120 4, 196 12"
                  fill="none"
                  stroke="#ff5a1f"
                  strokeWidth="9"
                  strokeLinecap="round"
                  pathLength={1}
                />
              </svg>
            </span>
            {second.slice(at + mark.length)}
          </span>
        </>
      )}
    </h1>
  );
}

/** "Made for [💔 My ex]": the chip flips to the next kind of chat every couple of seconds */
export function KindRotator() {
  const { t } = useI18n();
  const kinds = t.home.kinds;
  const [i, setI] = useState(0);
  const measure = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % kinds.length), 2000);
    return () => clearInterval(id);
  }, [kinds.length]);
  useLayoutEffect(() => {
    if (measure.current) setWidth(measure.current.offsetWidth);
  }, [i, kinds]);

  return (
    <p className="flex items-center justify-center gap-2 text-[15px] text-muted">
      <span>{t.home.kindsLead}</span>
      <span
        className="relative inline-flex h-10 items-center overflow-hidden rounded-full border border-line bg-white shadow-[0_6px_18px_-10px_rgba(0,0,0,0.3)] transition-[width] duration-500 ease-[cubic-bezier(.2,.9,.3,1.1)]"
        style={{ width: width ? width + 2 : undefined }}
        aria-live="polite"
      >
        <span key={i} className="kind-flip whitespace-nowrap px-4 font-medium text-ink">
          {kinds[i]}
        </span>
      </span>
      <span ref={measure} aria-hidden className="invisible absolute whitespace-nowrap px-4 font-medium">
        {kinds[i]}
      </span>
    </p>
  );
}

const HERO_CSS = `
.hero-pop { animation: hero-pop .7s cubic-bezier(.2,1.6,.4,1) both }
@keyframes hero-pop { from { opacity: 0; transform: translateY(18px) scale(.4) rotate(calc(var(--tilt) * -2)) } to { opacity: 1; transform: rotate(var(--tilt)) } }
.hero-float { animation: hero-float 4s ease-in-out infinite }
@keyframes hero-float { 50% { transform: translateY(-7px) } }
.hero-ring { translate: -50% -50%; animation: hero-ring 3.3s cubic-bezier(.2,.6,.3,1) infinite both }
@keyframes hero-ring { from { scale: .55; opacity: .9 } to { scale: 1.75; opacity: 0 } }
.hero-rayan { animation: hero-rayan .9s cubic-bezier(.2,.9,.3,1.05) both }
@keyframes hero-rayan { from { opacity: 0; transform: translateY(60px) } to { opacity: 1; transform: none } }
.hero-spark { animation: hero-spark 2.4s ease-in-out infinite }
@keyframes hero-spark { 50% { transform: rotate(180deg) scale(1.15) } }
.hero-stroke { stroke-dasharray: 1; stroke-dashoffset: 1; animation: hero-stroke .7s cubic-bezier(.6,0,.2,1) 1s forwards }
@keyframes hero-stroke { to { stroke-dashoffset: 0 } }
.kind-flip { animation: kind-flip .55s cubic-bezier(.2,.9,.3,1.2) both }
@keyframes kind-flip { from { opacity: 0; transform: translateY(70%) rotateX(-70deg) } to { opacity: 1; transform: none } }
@media (prefers-reduced-motion: reduce) {
  .hero-pop, .hero-float, .hero-ring, .hero-rayan, .hero-spark, .kind-flip { animation: none !important }
  .hero-stroke { animation: none; stroke-dashoffset: 0 }
}
`;
