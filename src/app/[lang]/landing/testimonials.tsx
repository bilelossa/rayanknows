"use client";

import { useRef } from "react";
import { useI18n } from "@/i18n/client";
import type { ChatKind } from "@/lib/chat/types";

export type PublicReview = { id: string; name: string; country: string | null; kind: ChatKind | null; rating: number; text: string };

const KIND_EMOJI: Record<ChatKind, string> = { couple: "💌", group: "😂", friend: "🫶", family: "🏠", work: "📋", other: "💬" };
const COLORS = ["#20b8a6", "#3b82f6", "#e1306c", "#f59e0b", "#8b5cf6", "#10b981"];

const flag = (country: string | null) =>
  country && /^[A-Z]{2}$/.test(country) ? String.fromCodePoint(...[...country].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";

/** Real customer reviews (approved in /admin), in a swipeable row with arrows */
export function Testimonials({ reviews }: { reviews: PublicReview[] }) {
  const { t } = useI18n();
  const row = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.85, behavior: "smooth" });
  return (
    <div>
      <div ref={row} className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {reviews.map((r, i) => (
          <figure key={r.id} className="w-[82%] max-w-[340px] shrink-0 snap-center rounded-3xl border border-line bg-white p-5 sm:w-[300px]">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full text-lg font-semibold text-white" style={{ background: COLORS[i % COLORS.length] }}>
                {r.name.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="font-semibold">
                  {r.name} {flag(r.country)}
                </p>
                {r.kind && (
                  <p className="text-sm text-muted">
                    {KIND_EMOJI[r.kind]} {t.reviews.tags[r.kind]}
                  </p>
                )}
              </div>
            </div>
            <p className="mt-3 text-[#f5a623]" aria-label={`${r.rating}/5`}>
              {"★".repeat(r.rating)}
              <span className="text-line">{"★".repeat(5 - r.rating)}</span>
            </p>
            <blockquote className="mt-2 leading-relaxed text-ink/85">{r.text}</blockquote>
          </figure>
        ))}
      </div>
      <div className="mt-4 flex justify-center gap-3">
        {[-1, 1].map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => scroll(dir)}
            aria-label={dir < 0 ? "←" : "→"}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white transition hover:border-ink/40"
          >
            {dir < 0 ? "‹" : "›"}
          </button>
        ))}
      </div>
    </div>
  );
}
