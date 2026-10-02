"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatThread, colorFor } from "@/app/components/motion";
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
};

export function ReportView({ markdown, participants, uploaderAlias, lang, kicker, shareUrl, pdfUrl }: Props) {
  const { t } = useI18n();
  const { title, intro, chapters } = splitReport(markdown);

  const order = Object.keys(participants);
  const names = order.slice(0, 4).join(" & ");
  const me = uploaderAlias && participants[uploaderAlias] ? uploaderAlias : null;

  const renderSegments = (text: string) =>
    segment(text).map((s, i) =>
      s.kind === "md" ? (
        <div key={i} className="report">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{s.text}</ReactMarkdown>
        </div>
      ) : (
        <div key={i} className="my-6">
          <ChatThread items={s.items} me={me} names={participants} colors={(a) => colorFor(a, order)} />
        </div>
      ),
    );

  return (
    <article dir={lang === "ar" ? "rtl" : "ltr"}>
      <p className="text-center text-sm text-muted">
        <span className="font-semibold text-ink">{kicker ?? t.report.kicker}</span>
        {names && <span> · {names}</span>}
      </p>
      {title && <h1 className="mt-8 font-serif text-[2.3rem] leading-[1.05] sm:text-[2.8rem]">{title}</h1>}

      <div className="mt-7 flex items-center gap-4 rounded-2xl border border-line bg-soft/60 p-4">
        <RayanAvatar size={52} />
        <div>
          <p className="font-medium">Rayan</p>
          <p className="text-muted">{t.report.tagline}</p>
        </div>
      </div>
      {(pdfUrl || shareUrl) && (
        <div className="mt-3 flex gap-2">
          {pdfUrl && (
            <a href={pdfUrl} className="flex-1 rounded-2xl bg-ink px-4 py-3.5 text-center text-lg text-white">
              {t.report.downloadPdf}
            </a>
          )}
          {shareUrl && <ShareButton url={shareUrl} title={t.report.shareTitle} label={t.report.share} />}
        </div>
      )}

      {intro.trim() && <div className="mt-9">{renderSegments(intro)}</div>}

      {chapters.map((c, i) => (
        <section key={i} className="mt-12 border-t border-line pt-10">
          <p className="text-xs font-semibold tracking-[0.25em] text-accent">
            {CHAPTER[lang].toUpperCase()} {i + 1}
          </p>
          <h2 className="mt-3 font-serif text-[1.75rem] leading-[1.12] sm:text-[2rem]">{c.title}</h2>
          <div className="mt-6">{renderSegments(c.text)}</div>
        </section>
      ))}
    </article>
  );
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
      className="flex-1 rounded-2xl border border-line px-4 py-3.5 text-lg"
    >
      {label}
    </button>
  );
}
