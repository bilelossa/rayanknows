"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatThread, colorFor, type ChatLook } from "@/app/components/motion";
import { RayanAvatar } from "@/app/components/rayan";
import { useI18n } from "@/i18n/client";
import type { ReportLang } from "@/lib/chat/types";
import { CHAPTER, segment, splitReport } from "@/lib/report-format";

type Props = {
  markdown: string;
  /** alias -> display name */
  participants: Record<string, string>;
  uploaderAlias: string | null;
  lang: ReportLang;
  /** Shown above the title */
  kicker?: string;
  /** Public read-only link; shows the share button when set */
  shareUrl?: string;
  /** Shows a "Télécharger le PDF" button */
  pdfUrl?: string;
  /** Quoted messages are drawn like the app the chat came from */
  look?: ChatLook;
  /** Who the report is about, shown next to the kicker (default: the first participants) */
  about?: string;
};

export function ReportView({ markdown, participants, uploaderAlias, lang, kicker, shareUrl, pdfUrl, look, about }: Props) {
  const { t } = useI18n();
  const { title, intro, chapters } = splitReport(markdown);

  const order = Object.keys(participants);
  const names = about ?? order.slice(0, 4).join(" & ");
  const me = uploaderAlias && participants[uploaderAlias] ? uploaderAlias : null;

  const renderSegments = (text: string) =>
    segment(text).map((s, i) =>
      s.kind === "md" ? (
        <div key={i} className="report">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{s.text}</ReactMarkdown>
        </div>
      ) : (
        <div key={i} className="my-6">
          <ChatThread items={s.items} me={me} names={participants} colors={(a) => colorFor(a, order)} look={look} />
        </div>
      ),
    );

  return (
    <article dir={lang === "ar" ? "rtl" : "ltr"}>
      <ReadingProgress />
      <p className="flex items-center justify-center gap-2 text-sm text-muted">
        <span className="flex items-center gap-1.5 rounded-full bg-[#fff3ec] px-3 py-1 font-semibold text-accent">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          {kicker ?? t.report.kicker}
        </span>
        {names && <span className="truncate">{names}</span>}
      </p>
      {title && <h1 className="rise mt-7 text-balance font-serif text-[2.4rem] leading-[1.04] sm:text-[2.9rem]">{title}</h1>}

      <div className="rise relative mt-7 flex items-center gap-4 overflow-hidden rounded-[24px] bg-ink p-4 text-white" style={{ animationDelay: "120ms" }}>
        <span aria-hidden className="absolute -right-10 -top-16 h-40 w-40 rounded-full bg-accent/40 blur-2xl" />
        <span className="relative rounded-full ring-2 ring-accent ring-offset-2 ring-offset-ink">
          <RayanAvatar size={50} />
        </span>
        <div className="relative">
          <p className="font-serif text-xl leading-none">Rayan</p>
          <p className="mt-1 text-[15px] leading-snug text-white/70">{t.report.tagline}</p>
        </div>
      </div>
      {(pdfUrl || shareUrl) && (
        <div className="mt-3 flex gap-2">
          {pdfUrl && (
            <a href={pdfUrl} className="flex flex-1 items-center justify-center rounded-2xl bg-accent px-4 py-3.5 text-center text-[17px] font-semibold text-white">
              {t.report.downloadPdf}
            </a>
          )}
          {shareUrl && <ShareButton url={shareUrl} title={t.report.shareTitle} label={t.report.share} />}
        </div>
      )}

      {intro.trim() && <div className="mt-9">{renderSegments(intro)}</div>}

      {chapters.map((c, i) => (
        <section key={i} className="mt-14">
          <div className="flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            <span className="text-accent">✦</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className="mt-8 flex items-end gap-4">
            <span className="font-serif text-[4.2rem] italic leading-[0.8] text-accent">{String(i + 1).padStart(2, "0")}</span>
            <p className="pb-1 text-xs font-semibold tracking-[0.25em] text-muted">{CHAPTER[lang].toUpperCase()}</p>
          </div>
          <h2 className="mt-3 font-serif text-[1.85rem] leading-[1.1] sm:text-[2.1rem]">{c.title}</h2>
          <div className="mt-6">{renderSegments(c.text)}</div>
        </section>
      ))}
    </article>
  );
}

/** Thin orange bar at the very top that fills as the report is read */
function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      setP(max > 0 ? Math.min(1, scrollY / max) : 0);
    };
    on();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
    };
  }, []);
  return <span aria-hidden className="fixed inset-x-0 top-0 z-40 h-[3px] origin-left bg-accent" style={{ transform: `scaleX(${p})` }} />;
}

function ShareButton({ url, title, label }: { url: string; title: string; label: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        const data = { title, url };
        if (navigator.share) navigator.share(data).catch(() => {});
        else navigator.clipboard?.writeText(url);
      }}
      className="flex-1 rounded-2xl border-2 border-ink px-4 py-3.5 text-[17px] font-semibold"
    >
      {label}
    </button>
  );
}
