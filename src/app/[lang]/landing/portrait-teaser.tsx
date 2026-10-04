import Link from "next/link";
import { RayanAvatar } from "@/app/components/rayan";
import type { Messages } from "@/i18n/messages";

const PEOPLE = [
  { emoji: "👩", color: "#e1306c" },
  { emoji: "❤️", color: "#8b5cf6" },
  { emoji: "💔", color: "#20b8a6" },
  { emoji: "🍻", color: "#f59e0b" },
];

/** Home page window onto the second product, placed once the visitor has understood the first one */
export function PortraitTeaser({ p, href, price }: { p: Messages["portrait"]; href: string; price: string }) {
  return (
    <div className="relative overflow-hidden rounded-[32px] bg-[#faf3ea] px-5 pb-7 pt-8 text-center sm:px-8">
      <span aria-hidden className="absolute -left-20 -top-24 h-64 w-64 rounded-full bg-accent/15 blur-3xl" />
      <span aria-hidden className="absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-[#8b5cf6]/10 blur-3xl" />

      {/* The people of your life, threaded to Rayan */}
      <div className="relative mx-auto flex h-[150px] max-w-[320px] items-center justify-center">
        <svg viewBox="0 0 320 150" className="absolute inset-0 h-full w-full" aria-hidden>
          {[
            ["M 40 34 C 90 40, 120 60, 150 72", PEOPLE[0].color],
            ["M 280 30 C 230 40, 200 60, 170 72", PEOPLE[1].color],
            ["M 42 120 C 90 112, 120 96, 150 84", PEOPLE[2].color],
            ["M 280 118 C 232 112, 200 96, 170 84", PEOPLE[3].color],
          ].map(([d, c]) => (
            <path key={d} d={d} fill="none" stroke={c} strokeWidth="2" strokeDasharray="4 7" strokeLinecap="round" className="teaser-thread" />
          ))}
        </svg>
        {PEOPLE.map((x, i) => (
          <span
            key={x.emoji}
            className="teaser-bob absolute flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-2xl shadow-[0_10px_24px_-12px_rgba(0,0,0,0.35)]"
            style={{ left: i % 2 ? undefined : 8, right: i % 2 ? 8 : undefined, top: i < 2 ? 6 : 94, animationDelay: `${i * 450}ms`, rotate: `${[-6, 5, 4, -5][i]}deg` }}
          >
            {x.emoji}
          </span>
        ))}
        <span className="relative rounded-full ring-4 ring-white shadow-[0_16px_34px_-14px_rgba(255,90,31,0.8)]">
          <RayanAvatar size={74} />
        </span>
      </div>

      <p className="relative mt-4 text-xs font-semibold uppercase tracking-[0.25em] text-accent">{p.teaserKicker}</p>
      <h2 className="relative mt-2 text-balance font-serif text-[2.2rem] leading-[1.08]">{p.teaserTitle}</h2>
      <p className="relative mx-auto mt-3 max-w-md text-[17px] leading-relaxed text-muted">{p.teaserText}</p>
      <div className="relative mt-5 flex flex-wrap justify-center gap-2">
        {p.teaserChips.map((c) => (
          <span key={c} className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[14px] font-medium shadow-[0_4px_12px_-8px_rgba(0,0,0,0.3)]">
            <span className="text-accent">✦</span>
            {c}
          </span>
        ))}
      </div>
      <Link href={href} className="group relative mt-6 flex items-center justify-center gap-3 rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white transition active:scale-[0.99]">
        {p.teaserCta}
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent transition-transform duration-300 group-hover:translate-x-1">→</span>
      </Link>
      <p className="relative mt-3 text-sm text-muted">{p.teaserMeta(price)}</p>
      <style>{`
        .teaser-thread { animation: teaser-thread 1.2s linear infinite }
        @keyframes teaser-thread { to { stroke-dashoffset: -22 } }
        .teaser-bob { animation: teaser-bob 4s ease-in-out infinite }
        @keyframes teaser-bob { 50% { transform: translateY(-5px) } }
        @media (prefers-reduced-motion: reduce) { .teaser-thread, .teaser-bob { animation: none } }
      `}</style>
    </div>
  );
}
