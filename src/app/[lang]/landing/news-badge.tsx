"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { InstagramIcon } from "./demo";

/** The "new" pill under the hero, flipping between the launches: Instagram DMs, the Joker, the portrait */
export function NewsBadge() {
  const { t, path } = useI18n();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((n) => (n + 1) % 3), 3600);
    return () => clearInterval(id);
  }, []);
  // "Nouveau : tes DM Instagram aussi" -> a "Nouveau" tag + "tes DM Instagram aussi"
  const [tag, igText] = t.home.newBadge.includes(":") ? t.home.newBadge.split(/\s*:\s*/, 2) : ["", t.home.newBadge];
  const slides = [
    {
      href: path("/start"),
      ring: "linear-gradient(90deg, #f9a03f, #e1306c, #833ab4, #f9a03f)",
      icon: <InstagramIcon className="h-5 w-5" />,
      text: igText.charAt(0).toUpperCase() + igText.slice(1),
    },
    {
      href: `${path("")}#joker`,
      ring: "linear-gradient(90deg, #ff5a1f, #111111, #ff5a1f)",
      icon: <span aria-hidden className="text-base leading-none">🃏</span>,
      text: t.joker.homeBadge,
    },
    {
      href: path("/portrait"),
      ring: "linear-gradient(90deg, #ff5a1f, #e1306c, #8b5cf6, #20b8a6, #ff5a1f)",
      icon: <span aria-hidden className="text-base leading-none">👥</span>,
      text: t.portrait.homeBadge,
    },
  ];
  const s = slides[i];
  return (
    <span className="home-rise mt-6 flex justify-center" style={{ animationDelay: "60ms" }}>
    <Link
      key={i}
      href={s.href}
      className="news-badge inline-flex max-w-full items-center rounded-full p-[2px] text-sm font-semibold"
      style={{ backgroundImage: s.ring }}
    >
      <span className="news-flip flex min-w-0 items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-4">
        {tag && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">{tag}</span>}
        {s.icon}
        <span className="truncate">{s.text}</span>
        <span className="text-accent">→</span>
      </span>
      <style>{`
        .news-badge { background-size: 300% 100%; animation: badge-shine 6s linear infinite }
        .news-flip { animation: news-flip .5s cubic-bezier(.2,.9,.3,1.2) both }
        @keyframes news-flip { from { opacity: 0; transform: translateY(60%) rotateX(-70deg) } }
        @keyframes badge-shine { to { background-position: 300% 0 } }
        @media (prefers-reduced-motion: reduce) { .news-badge, .news-flip { animation: none } }
      `}</style>
    </Link>
    </span>
  );
}
