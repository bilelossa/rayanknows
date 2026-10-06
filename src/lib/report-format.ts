import type { ReportLang } from "./chat/types";

// Shared by the web view and the PDF: how a report's markdown is split into title, chapters and bubbles.

export const CHAPTER: Record<ReportLang, string> = {
  fr: "Chapitre",
  en: "Chapter",
  es: "Capítulo",
  pt: "Capítulo",
  it: "Capitolo",
  de: "Kapitel",
  tr: "Bölüm",
  ar: "الفصل",
};

// "> **Didim** : t'as mangé ?"  (also tolerates "—" or "-" instead of ":")
const BUBBLE = /^>\s*\*\*(.+?)\*\*\s*[:：—–-]\s*(.+)$/;
const PLAIN_QUOTE = /^>\s?(.*)$/;

export type Bubble = { sender: string | null; text: string };
export type Segment = { kind: "md"; text: string } | { kind: "bubbles"; items: Bubble[] };

export function splitReport(markdown: string) {
  const lines = markdown.split("\n");
  const titleLine = lines.find((l) => l.startsWith("# "));
  const title = titleLine?.slice(2).trim() ?? "";
  const body = lines.filter((l) => l !== titleLine).join("\n");
  // Intro before the first chapter, then one block per "## " heading
  const parts = body.split(/^## /m);
  const chapters = parts.slice(1).map((p) => {
    const nl = p.indexOf("\n");
    return { title: (nl === -1 ? p : p.slice(0, nl)).trim(), text: nl === -1 ? "" : p.slice(nl + 1) };
  });
  return { title, intro: parts[0], chapters };
}

/** Splits a chapter into markdown prose and runs of WhatsApp bubbles */
export function segment(text: string): Segment[] {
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
      // The transcript joins a burst of messages with "‖": each part is its own bubble
      const items = item.text.split(/\s*‖\s*/).filter(Boolean).map((t) => ({ sender: item.sender, text: stripQuotes(t) }));
      if (last?.kind === "bubbles") last.items.push(...items);
      else out.push({ kind: "bubbles", items });
    } else if (plain && !plain[1].trim() && last?.kind === "bubbles") {
      // empty ">" line inside a quote run
    } else if (last?.kind === "md") {
      last.text += "\n" + prose(line);
    } else {
      out.push({ kind: "md", text: prose(line) });
    }
  }
  return out;
}

/** In running text, a quoted burst reads like WhatsApp's own line breaks */
function prose(line: string) {
  return line.replace(/\s*‖\s*/g, " / ");
}

function stripQuotes(s: string) {
  return s.trim().replace(/^[«"“*_]+\s*/, "").replace(/\s*[»"”*_]+$/, "");
}
