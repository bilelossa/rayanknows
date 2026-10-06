"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/i18n/client";
import { campaignCopy } from "@/i18n/campaigns";

export type RewardInfo = { code: string; expiresAt: string; used: boolean };

/** The -50 % code unlocked by a review: copy button, how it applies, then "which chat next?" */
export function RewardReveal({ reward }: { reward: RewardInfo | null }) {
  const { t, locale, intl, path } = useI18n();
  const c = campaignCopy(locale).reward;
  const [copied, setCopied] = useState(false);
  const date = reward ? new Date(reward.expiresAt).toLocaleDateString(intl, { day: "numeric", month: "long" }) : "";

  async function copy() {
    if (!reward) return;
    await navigator.clipboard?.writeText(reward.code).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rise">
      <h2 className="font-serif text-[2rem] leading-tight">{c.thanks}</h2>
      {!reward ? (
        <p className="mt-3 text-lg text-muted">{c.unavailable}</p>
      ) : reward.used ? (
        <p className="mt-3 text-lg text-muted">{c.used}</p>
      ) : (
        <>
          <p className="mt-3 text-muted">{c.codeIntro}</p>
          <div className="mt-2 rounded-[22px] border-2 border-dashed border-[#ff5a1f] bg-white px-5 py-4 text-center font-mono text-[1.7rem] font-bold tracking-[0.12em]">{reward.code}</div>
          <button type="button" onClick={copy} className="mt-3 w-full rounded-2xl border-2 border-ink bg-white px-6 py-3 text-lg font-semibold">
            {copied ? c.copied : c.copy}
          </button>
          <p className="mt-4 text-[0.95rem] leading-relaxed">✓ {c.applied}</p>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-muted">{c.manual}</p>
          <p className="mt-2 text-[0.95rem] text-muted">{c.valid(date)}</p>

          <h3 className="mt-8 font-serif text-[1.6rem] leading-tight">{c.nextTitle}</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {t.home.kinds.map((kind) => (
              <Link key={kind} href={path("/start")} className="rounded-full bg-white px-4 py-2 text-[0.95rem] shadow-sm transition-transform hover:scale-105">
                {kind}
              </Link>
            ))}
          </div>
          <Link href={path("/start")} className="mt-5 block w-full rounded-2xl bg-ink px-6 py-4 text-center text-lg font-semibold text-white">
            {c.nextCta}
          </Link>
        </>
      )}
    </div>
  );
}
