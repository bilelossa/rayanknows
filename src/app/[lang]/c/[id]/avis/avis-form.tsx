"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { campaignCopy } from "@/i18n/campaigns";
import { RewardReveal, type RewardInfo } from "../reward";

/** The review page the email leads to: stars, two lines, first name; sending reveals the -50 % code */
export function AvisForm({ id, reviewed }: { id: string; reviewed: boolean }) {
  const { t, locale } = useI18n();
  const r = t.reviews;
  const c = campaignCopy(locale).reward;
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(true);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">(reviewed ? "sending" : "idle");
  const [reward, setReward] = useState<RewardInfo | null>(null);

  // Already reviewed (back from the email again): show the code straight away
  useEffect(() => {
    if (!reviewed) return;
    fetch(`/api/chats/${id}/review`)
      .then((res) => res.json())
      .then((data: { reward?: RewardInfo | null }) => {
        setReward(data.reward ?? null);
        setState("done");
      })
      .catch(() => setState("done"));
  }, [id, reviewed]);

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
    setState("done");
  }

  if (state === "done") return <RewardReveal reward={reward} />;

  const ready = rating > 0 && text.trim().length >= 3 && name.trim().length > 0;
  return (
    <div>
      <div className="rounded-[24px] bg-white p-5 shadow-sm">
        <p className="text-lg font-semibold">🎁 {c.giftTitle}</p>
        <p className="mt-1 text-muted">{c.giftLocked}</p>
        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-soft px-4 py-3">
          <span aria-hidden>🔒</span>
          <span className="select-none font-mono text-lg tracking-[0.12em] blur-[6px]">AVIS-R4Y4NK</span>
        </div>
      </div>

      <div className="mt-6 flex gap-1" role="radiogroup" aria-label={r.rating} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n}/5`}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
            className="text-[2.4rem] leading-none transition-transform duration-150 hover:scale-110 active:scale-95"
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
        rows={5}
        placeholder={c.placeholder}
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
        {state === "sending" ? c.sending : c.send}
      </button>
      {state === "error" && <p className="mt-3 text-red-700">{t.errors.generic}</p>}
    </div>
  );
}
