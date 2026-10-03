"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { RayanClip } from "@/app/components/rayan-clip";
import { useI18n } from "@/i18n/client";

/** Closing card: Rayan leans out of the top edge and shows his phone as it scrolls in */
export function FinalCta() {
  const { t, path } = useI18n();
  const root = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className="relative pt-[150px]">
      {/* Behind the card: only his top half sticks out */}
      <div
        className="absolute left-1/2 top-0 h-[190px] w-[200px] overflow-hidden transition-[opacity,transform] duration-700 ease-[cubic-bezier(.2,.9,.3,1.1)]"
        style={{ opacity: seen ? 1 : 0, transform: `translate(-50%, ${seen ? 0 : 60}px)` }}
      >
        <RayanClip clip="show" playing={seen} className="absolute left-0 top-0 h-[355px] w-full" />
      </div>
      <div className="relative overflow-hidden rounded-[28px] bg-ink px-6 pb-10 pt-9 text-center text-white">
        <div aria-hidden className="absolute inset-x-0 -top-24 mx-auto h-48 w-72 rounded-full bg-accent/35 blur-3xl" />
        <p className="relative text-balance font-serif text-[2rem] leading-tight">{t.landing.finalTitle}</p>
        <Link
          href={path("/start")}
          className="group relative mt-7 flex items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink transition active:scale-[0.99]"
        >
          {t.home.cta.replace(/\s*→$/, "")}
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform duration-300 group-hover:translate-x-1">→</span>
        </Link>
        <p className="relative mt-3 text-sm text-white/55">{t.home.reassurance}</p>
      </div>
    </div>
  );
}
