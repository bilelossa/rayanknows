"use client";

import { useState } from "react";
import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { campaignCopy } from "@/i18n/campaigns";
import { REVIEW_PROMO_ACTIVE } from "@/lib/promo";
import { RewardReveal, type RewardInfo } from "./reward";

/** Stars + a few words + first name, asked once the report is read; sending it unlocks -50 % on the next report */
export function ReviewForm({ id, alreadySent }: { id: string; alreadySent: boolean }) {
  const { t, locale, path } = useI18n();
  const r = t.reviews;
  const c = campaignCopy(locale).reward;
  const [reward, setReward] = useState<RewardInfo | null>(null);
  const [justSent, setJustSent] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(alreadySent ? "sent" : "idle");

  if (state === "sent" && justSent && REVIEW_PROMO_ACTIVE) {
    return (
      <section id="review" className="mt-12 scroll-mt-6 rounded-[30px] bg-[#fff3ec] p-5 sm:p-7">
        <RewardReveal reward={reward} />
      </section>
    );
  }
  if (state === "sent") {
    return (
      <div id="review" className="rise mt-12 rounded-3xl bg-soft p-6 text-center text-lg">
        <p>{r.thanks}</p>
        {REVIEW_PROMO_ACTIVE && (
        <Link href={path(`/c/${id}/avis`)} className="mt-3 inline-block font-semibold underline">
          {c.seeCode}
        </Link>
        )}
      </div>
    );
  }

  async function send() {
    setState("sending");
    const res = await fetch(`/api/chats/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-rk-ui": locale },
      body: JSON.stringify({ rating, text, name, consent }),
    }).catch(() => null);
    if (!res?.ok) return setState("error");
    const data = (await res.json().catch(() => ({}))) as { reward?: RewardInfo | null };
    setReward(data.reward ?? null);
    setJustSent(true);
    setState("sent");
  }

  const ready = rating > 0 && text.trim().length >= 3 && name.trim().length > 0;
  return (
    <section id="review" className="mt-12 scroll-mt-6 rounded-[30px] bg-[#fff3ec] p-5 sm:p-7">
      {REVIEW_PROMO_ACTIVE && <p className="mb-2 text-sm font-bold text-[#ff5a1f]">{c.reportBanner}</p>}
      <h2 className="font-serif text-[1.9rem] leading-tight">{r.formTitle}</h2>
      <p className="mt-1 text-muted">{r.formHint}</p>

      <div className="mt-5 flex gap-1" role="radiogroup" aria-label={r.rating} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n}/5`}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
            className="text-[2.2rem] leading-none transition-transform duration-150 hover:scale-110 active:scale-95"
            style={{ color: n <= (hover || rating) ? "#ff5a1f" : "#e8d9cf" }}
          >
            ★
          </button>
        ))}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={600}
        rows={4}
        placeholder={r.textPlaceholder}
        className="mt-4 w-full rounded-[20px] border-2 border-transparent bg-white p-4 text-lg outline-none focus:border-ink"
      />
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={30}
        placeholder={r.namePlaceholder}
        autoComplete="given-name"
        className="mt-3 w-full rounded-[20px] border-2 border-transparent bg-white px-4 py-3 text-lg outline-none focus:border-ink"
      />
      <label className="mt-4 flex items-start gap-3 text-sm text-muted">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-ink" />
        {r.consent}
      </label>
      <button
        type="button"
        disabled={!ready || state === "sending"}
        onClick={send}
        className="mt-5 w-full rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white disabled:bg-[#b9b5b1]"
      >
        {r.send}
      </button>
      {state === "error" && <p className="mt-3 text-red-700">{t.errors.generic}</p>}
    </section>
  );
}
