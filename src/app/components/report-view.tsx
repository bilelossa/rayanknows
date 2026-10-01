"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatThread, colorFor } from "@/app/components/motion";
import { RAYAN_TAGLINE, RayanAvatar } from "@/app/components/rayan";
import type { ReportLang } from "@/lib/chat/types";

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
};

const CHAPTER: Record<ReportLang, string> = {
  fr: "Chapitre",
  en: "Chapter",
  es: "Capítulo",
  pt: "Capítulo",
  it: "Capitolo",
  ar: "الفصل",
};

// "> **Didim** : t'as mangé ?"  (also tolerates "—" or "-" instead of ":")
const BUBBLE = /^>\s*\*\*(.+?)\*\*\s*[:：—–-]\s*(.+)$/;
const PLAIN_QUOTE = /^>\s?(.*)$/;

type Segment = { kind: "md"; text: string } | { kind: "bubbles"; items: { sender: string | null; text: string }[] };

/** Splits a chapter into markdown prose and runs of WhatsApp bubbles */
function segment(text: string): Segment[] {
  const out: Segment[] = [];
  for (const line of text.split("\n")) {
    const bubble = BUBBLE.exec(line) ?? null;
    const plain = bubble ? null : PLAIN_QUOTE.exec(line);
    const item = bubble
      ? { sender: bubble[1].trim(), text: stripQuotes(bubble[2]) }
      : plain && plain[1].trim()
        ? { sender: null, text: stripQuotes(plain[1]) }
        : null;
    const last = out[out.length - 1];
    if (item) {
      if (last?.kind === "bubbles") last.items.push(item);
      else out.push({ kind: "bubbles", items: [item] });
    } else if (plain && !plain[1].trim() && last?.kind === "bubbles") {
      // empty ">" line inside a quote run
    } else if (last?.kind === "md") {
      last.text += "\n" + line;
    } else {
      out.push({ kind: "md", text: line });
    }
  }
  return out;
}

function stripQuotes(s: string) {
  return s.trim().replace(/^[«"“*_]+\s*/, "").replace(/\s*[»"”*_]+$/, "");
}

export function ReportView({ markdown, participants, uploaderAlias, lang, kicker = "Rapport", shareUrl }: Props) {
  const lines = markdown.split("\n");
  const titleLine = lines.find((l) => l.startsWith("# "));
  const title = titleLine?.slice(2).trim() ?? "";
  const body = lines.filter((l) => l !== titleLine).join("\n");

  // Intro before the first chapter, then one block per "## " heading
  const parts = body.split(/^## /m);
  const intro = parts[0];
  const chapters = parts.slice(1).map((p) => {
    const nl = p.indexOf("\n");
    return { title: (nl === -1 ? p : p.slice(0, nl)).trim(), text: nl === -1 ? "" : p.slice(nl + 1) };
  });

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
        <span className="font-semibold text-ink">{kicker}</span>
        {names && <span> · {names}</span>}
      </p>
      {title && <h1 className="mt-8 font-serif text-[2.3rem] leading-[1.05] sm:text-[2.8rem]">{title}</h1>}

      <div className="mt-7 flex items-center gap-4 rounded-2xl border border-line bg-soft/60 p-4">
        <RayanAvatar size={52} />
        <div>
          <p className="font-medium">Rayan</p>
          <p className="text-muted">{RAYAN_TAGLINE}</p>
        </div>
      </div>
      {shareUrl && <ShareButton url={shareUrl} />}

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

function ShareButton({ url }: { url: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        const data = { title: "Ce que Rayan pense de nous", url };
        if (navigator.share) navigator.share(data).catch(() => {});
        else navigator.clipboard?.writeText(url);
      }}
      className="mt-3 w-full rounded-2xl border border-line px-4 py-3.5 text-lg"
    >
      ⇪ Partager le rapport
    </button>
  );
}
