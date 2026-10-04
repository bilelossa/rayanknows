import Link from "next/link";
import { RayanAvatar } from "./rayan";

/** End of a report: Rayan offers the portrait, at 17 € for someone who really paid this report */
export function PortraitUpsell({
  href,
  title,
  text,
  cta,
  discounted,
  discountNote,
}: {
  href: string;
  title: string;
  text: string;
  cta: string;
  discounted: boolean;
  /** "your 12.99 € deducted" */
  discountNote: string;
}) {
  return (
    <section className="relative mt-14 overflow-hidden rounded-[30px] bg-ink p-6 text-white">
      <span aria-hidden className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/40 blur-3xl" />
      <div className="relative flex items-center gap-3">
        <span className="rounded-full ring-2 ring-accent ring-offset-2 ring-offset-ink">
          <RayanAvatar size={44} />
        </span>
        <span className="flex -space-x-2" aria-hidden>
          {["#e1306c", "#8b5cf6", "#20b8a6", "#f59e0b"].map((c) => (
            <span key={c} className="h-7 w-7 rounded-full ring-2 ring-ink" style={{ background: c }} />
          ))}
        </span>
      </div>
      <p className="relative mt-4 font-serif text-[1.9rem] leading-tight">{title}</p>
      <p className="relative mt-2 text-white/70">{text}</p>
      <p className="relative mt-5 flex items-baseline gap-2">
        {discounted ? (
          <>
            <s className="text-white/50">29,99&nbsp;€</s>
            <span className="font-serif text-[2rem] leading-none text-accent">17&nbsp;€</span>
            <span className="text-sm text-white/60">{discountNote}</span>
          </>
        ) : (
          <span className="font-serif text-[2rem] leading-none">29,99&nbsp;€</span>
        )}
      </p>
      <Link href={href} className="group relative mt-4 flex items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink">
        {cta}
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform group-hover:translate-x-1">→</span>
      </Link>
    </section>
  );
}
