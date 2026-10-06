"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import type { ChatKind } from "@/lib/chat/types";

/** `lang`: the language the review is written in (detected when saved), null when unknown */
export type PublicReview = { id: string; name: string; country: string | null; kind: ChatKind | null; rating: number; text: string; lang: string | null };

type Translation = { state: "loading" } | { state: "shown"; text: string } | { state: "hidden"; text: string } | { state: "failed" };

const KIND_EMOJI: Record<ChatKind, string> = { couple: "💌", group: "😂", friend: "🫶", family: "🏠", work: "📋", other: "💬" };
const COLORS = ["#20b8a6", "#3b82f6", "#e1306c", "#f59e0b", "#8b5cf6", "#10b981"];

const flag = (country: string | null) =>
  country && /^[A-Z]{2}$/.test(country) ? String.fromCodePoint(...[...country].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";

/** Real customer reviews (approved in /admin), newest first, in a swipeable row with arrows */
export function Testimonials({ reviews }: { reviews: PublicReview[] }) {
  const { t, locale } = useI18n();
  const [translations, setTranslations] = useState<Record<string, Translation>>({});
  const set = (id: string, tr: Translation) => setTranslations((all) => ({ ...all, [id]: tr }));

  /** Translated once, then the button toggles between the translation and the original */
  async function toggle(r: PublicReview) {
    const current = translations[r.id];
    if (current?.state === "loading") return;
    if (current?.state === "shown") return set(r.id, { state: "hidden", text: current.text });
    if (current?.state === "hidden") return set(r.id, { state: "shown", text: current.text });
    set(r.id, { state: "loading" });
    try {
      const res = await fetch(`/api/reviews/${r.id}/translate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to: locale }) });
      const data = await res.json();
      if (!res.ok || !data.text) throw new Error(data.error ?? res.status);
      set(r.id, { state: "shown", text: data.text });
    } catch {
      set(r.id, { state: "failed" });
    }
  }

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
            <blockquote className="mt-2 leading-relaxed text-ink/85" lang={translations[r.id]?.state === "shown" ? locale : (r.lang ?? undefined)}>
              {(() => {
                const tr = translations[r.id];
                return tr?.state === "shown" ? tr.text : r.text;
              })()}
            </blockquote>
            {/* Only for a review written in another language than the site's */}
            {r.lang && r.lang !== locale && (
              <button
                type="button"
                onClick={() => toggle(r)}
                disabled={translations[r.id]?.state === "loading" || translations[r.id]?.state === "failed"}
                className="mt-3 text-sm font-medium text-muted underline underline-offset-2 disabled:no-underline"
              >
                {(() => {
                  const tr = translations[r.id];
                  if (tr?.state === "loading") return t.reviews.translating;
                  if (tr?.state === "failed") return t.reviews.translateFailed;
                  if (tr?.state === "shown") return `${t.reviews.translated} · ${t.reviews.original}`;
                  return `🌐 ${t.reviews.translate}`;
                })()}
              </button>
            )}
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
