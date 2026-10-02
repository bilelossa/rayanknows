"use client";

import { useEffect, useRef, useState } from "react";
import { RayanAvatar } from "@/app/components/rayan";
import { useI18n } from "@/i18n/client";

/** "Not an AI that agrees with you": a typical AI's flattering answer vs Rayan's, then three promises */
export function Why() {
  const { t } = useI18n();
  const w = t.landing.why;
  const root = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const show = (delay: number) => ({
    opacity: seen ? 1 : 0,
    transform: seen ? "none" : "translateY(18px)",
    transition: `opacity .6s ease ${delay}ms, transform .7s cubic-bezier(.2,.8,.2,1) ${delay}ms`,
  });

  return (
    <div ref={root}>
      <h2 className="text-balance text-center font-serif text-[2.2rem] leading-tight" style={show(0)}>
        {w.title}
      </h2>

      <div className="mt-7 flex flex-col gap-3">
        {/* The flattering answer, crossed out */}
        <div className="flex items-end gap-3" style={show(150)}>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-soft text-xl">🤖</span>
          <div className="relative max-w-[82%] rounded-3xl rounded-bl-md bg-soft px-4 py-3 text-muted">
            <p className="text-xs font-semibold uppercase tracking-wide">{w.otherLabel}</p>
            <p className="mt-1">{w.otherQuote}</p>
            <span
              aria-hidden
              className="absolute left-3 right-3 top-1/2 h-[3px] origin-left rounded-full bg-[#e5484d]"
              style={{ transform: `scaleX(${seen ? 1 : 0}) rotate(-4deg)`, transition: "transform .5s cubic-bezier(.6,0,.2,1) 900ms" }}
            />
          </div>
        </div>
        {/* Rayan's */}
        <div className="flex items-end justify-end gap-3" style={show(1300)}>
          <div className="max-w-[82%] rounded-3xl rounded-br-md bg-ink px-4 py-3 text-white shadow-[0_14px_30px_-14px_rgba(0,0,0,0.5)]">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">Rayan</p>
            <p className="mt-1">{w.rayanQuote}</p>
          </div>
          <RayanAvatar size={44} />
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {w.points.map((p, i) => (
          <div key={p.title} className="rounded-3xl border border-line bg-white p-5" style={show(1600 + i * 120)}>
            <span className="text-2xl">{p.icon}</span>
            <p className="mt-2 text-lg font-semibold">{p.title}</p>
            <p className="mt-1 text-muted">{p.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
