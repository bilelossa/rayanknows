import Link from "next/link";
import { RayanAvatar } from "@/app/components/rayan";
import type { Messages } from "@/i18n/messages";

/**
 * Home page: the Joker sold as part of the report (it comes free with it), right after the visitor has
 * understood what a report is; the portrait, a product of its own, comes after.
 */
export function JokerTeaser({ j, href, cta }: { j: Messages["joker"]; href: string; cta: string }) {
  return (
    <div className="relative overflow-hidden rounded-[32px] bg-ink px-5 pb-7 pt-8 text-white sm:px-8">
      <span aria-hidden className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent/35 blur-3xl" />
      <p className="relative text-center text-xs font-semibold uppercase tracking-[0.25em] text-accent">{j.homeKicker}</p>
      <h2 className="relative mt-3 text-balance text-center font-serif text-[2.1rem] leading-[1.08]">{j.homeTitle}</h2>
      <p className="relative mx-auto mt-3 max-w-md text-center text-[17px] leading-relaxed text-white/70">{j.homeText}</p>

      {/* A received message, then Rayan's take on it */}
      <div className="relative mx-auto mt-6 flex max-w-sm flex-col gap-2.5">
        <p className="joker-in max-w-[85%] self-start rounded-[20px] rounded-bl-md bg-white px-4 py-2.5 text-[15px] leading-snug text-ink">{j.homeTheirs}</p>
        <div className="joker-in flex items-end gap-2 self-end" style={{ animationDelay: "500ms" }}>
          <p className="max-w-[260px] rounded-[20px] rounded-br-md bg-accent px-4 py-2.5 text-[15px] leading-snug text-white">{j.homeRayan}</p>
          <span className="shrink-0 rounded-full ring-2 ring-white/20">
            <RayanAvatar size={30} />
          </span>
        </div>
      </div>

      <Link href={href} className="group relative mt-7 flex items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink transition active:scale-[0.99]">
        {cta}
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform duration-300 group-hover:translate-x-1">→</span>
      </Link>
      <p className="relative mt-3 text-center text-sm text-white/55">🃏 {j.homeMeta}</p>
      <style>{`
        .joker-in { animation: joker-in .6s cubic-bezier(.2,.9,.3,1.2) both }
        @keyframes joker-in { from { opacity: 0; transform: translateY(10px) scale(.97) } }
        @media (prefers-reduced-motion: reduce) { .joker-in { animation: none } }
      `}</style>
    </div>
  );
}
