import Image from "next/image";
import { InstagramIcon, WhatsAppIcon } from "./demo";

// Overlapping bubbles above the title: Rayan, WhatsApp, and the kinds of chats he reads
const BUBBLES = [
  { emoji: "💔", bg: "#ffe1e6" },
  { emoji: "😂", bg: "#fff1c2" },
  { kind: "rayan" as const },
  { kind: "whatsapp" as const },
  { kind: "instagram" as const },
  { emoji: "🏠", bg: "#e9e2ff" },
  { emoji: "👀", bg: "#dff3ff" },
];

export function HeroArt() {
  return (
    <div className="flex justify-center">
      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="hero-bubble -ml-3 flex h-[58px] w-[58px] items-center justify-center overflow-hidden rounded-full border-[3px] border-white text-[26px] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.35)] first:ml-0"
          style={{
            background: "bg" in b ? b.bg : "#fff",
            zIndex: b.kind === "rayan" ? 10 : 6 - Math.abs(2 - i),
            animationDelay: `${i * 70}ms, ${900 + i * 260}ms`,
            transform: b.kind === "rayan" ? "scale(1.18)" : undefined,
          }}
        >
          {b.kind === "rayan" ? (
            <Image src="/rayan/avatar.webp" alt="Rayan" width={64} height={64} priority className="h-full w-full object-cover" />
          ) : b.kind === "whatsapp" ? (
            <WhatsAppIcon className="h-full w-full" />
          ) : b.kind === "instagram" ? (
            <InstagramIcon className="h-full w-full" />
          ) : (
            b.emoji
          )}
        </span>
      ))}
      <style>{`
        .hero-bubble { animation: hero-pop .6s cubic-bezier(.2,1.5,.4,1) both, hero-float 4s ease-in-out infinite }
        @keyframes hero-pop { from { opacity: 0; transform: translateY(14px) scale(.6) } }
        @keyframes hero-float { 50% { translate: 0 -5px } }
        @media (prefers-reduced-motion: reduce) { .hero-bubble { animation: none } }
      `}</style>
    </div>
  );
}

/** Endless row of chat types, fading at both edges */
export function Marquee({ items }: { items: string[] }) {
  const row = [...items, ...items];
  return (
    <div className="relative -mx-5 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
      <div className="marquee flex w-max gap-2 py-1">
        {row.map((k, i) => (
          <span key={i} aria-hidden={i >= items.length} className="whitespace-nowrap rounded-full border border-line bg-white px-4 py-2 text-[15px] text-muted">
            {k}
          </span>
        ))}
      </div>
      <style>{`
        .marquee { animation: marquee 38s linear infinite }
        .marquee:hover { animation-play-state: paused }
        @keyframes marquee { to { transform: translateX(calc(-50% - 4px)) } }
        @media (prefers-reduced-motion: reduce) { .marquee { animation: none } }
      `}</style>
    </div>
  );
}
