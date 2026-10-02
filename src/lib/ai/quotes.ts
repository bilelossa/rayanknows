import type { ParsedChat } from "../chat/types";

// Last line of defence on quote fidelity, applied to every report and preview before it is saved:
// a quoted bubble must be a real message. A slightly reworded one is swapped for the exact message;
// one that can't be found is dropped. An inline « quote » that isn't in the chat loses its quote
// marks (it was a paraphrase). The model is told the same thing, this makes it a guarantee.

const BUBBLE = /^(>\s*\*\*(.+?)\*\*\s*[:：—–-]\s*)(.+)$/;
// « … », “ … ”, „ … “ and "…" with at least three words inside
const INLINE = /«\s*([^«»\n]{3,}?)\s*»|“([^“”\n]{3,}?)”|„([^„“\n]{3,}?)“|"([^"\n]{3,}?)"/g;

export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const words = (s: string) => new Set(normalize(s).split(" ").filter(Boolean));

function overlap(a: Set<string>, b: Set<string>) {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / Math.max(1, Math.max(a.size, b.size));
}

export type QuoteFix = { text: string; replaced: number; dropped: number; unquoted: number };

export function fixQuotes(markdown: string, chat: ParsedChat): QuoteFix {
  const messages = chat.messages.filter((m) => m.text);
  const normalized = messages.map((m) => normalize(m.text));
  // One line per message, plus everything run together: a quote may join consecutive messages ("a / b", "a ‖ b")
  const haystack = `\n${normalized.join("\n")}\n\u0000${normalized.join(" ")}`;
  // Aliases and display names both resolve to the alias used in messages
  const aliasOf = new Map<string, string>();
  for (const [alias, display] of Object.entries(chat.participants)) {
    aliasOf.set(normalize(alias), alias);
    aliasOf.set(normalize(display), alias);
  }
  const found = (text: string) => {
    const n = normalize(text);
    return n.split(" ").length < 2 || haystack.includes(n);
  };
  const closest = (text: string, sender: string | undefined) => {
    const target = words(text);
    let best: { score: number; text: string } | null = null;
    for (const m of messages) {
      if (sender && m.sender !== sender) continue;
      const score = overlap(target, words(m.text));
      if (!best || score > best.score) best = { score, text: m.text };
    }
    return best && best.score >= 0.6 ? best.text : null;
  };

  let replaced = 0;
  let dropped = 0;
  let unquoted = 0;
  const lines: string[] = [];
  for (const line of markdown.split("\n")) {
    const bubble = BUBBLE.exec(line);
    if (bubble) {
      const [, head, name, body] = bubble;
      const sender = aliasOf.get(normalize(name));
      const parts = body.split(/\s*‖\s*/).map((p) => p.trim().replace(/^[«"“„]\s*|\s*[»"”“]$/g, ""));
      const kept = parts.flatMap((p) => {
        if (found(p)) return [p];
        const real = closest(p, sender);
        if (real) {
          replaced++;
          return [real.length > 240 ? `${real.slice(0, 238)}…` : real];
        }
        dropped++;
        return [];
      });
      if (kept.length) lines.push(head + kept.join(" ‖ "));
      continue;
    }
    // Headings keep their quotes (a title can play on words); body text loses fake quotes
    if (line.startsWith("#")) {
      lines.push(line);
      continue;
    }
    lines.push(
      line.replace(INLINE, (all, a, b, c, d) => {
        const inner = a ?? b ?? c ?? d;
        if (inner.trim().split(/\s+/).length < 3 || found(inner)) return all;
        unquoted++;
        return inner;
      }),
    );
  }
  // A bubble run that lost all its bubbles can leave an empty quote marker behind
  return { text: lines.join("\n").replace(/\n>\s*\n(?=\n|$)/g, "\n"), replaced, dropped, unquoted };
}
