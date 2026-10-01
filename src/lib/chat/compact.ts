import type { Message } from "./types";
import { isoDay } from "./stats";

// Turns messages into the compact transcript the model reads:
//   ## 2023-03-12 (dim.)
//   21:45 Marie: t'es où ? ‖ réponds ‖ [média ×2]
// Dropping full timestamps per line roughly halves the token count, and a burst of
// messages from the same person shares one time and name (nothing of the text is lost).

export type DayBlock = { date: string; text: string; tokens: number; messages: number };

const WEEKDAY = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const EMOTIONAL =
  /(je t'?aime|jtm|love you|te quiero|te amo|ti amo|désolé|pardon|sorry|tu me manques|miss you|on arrête|c'est fini|break up|rupture|pleur|cry|énervé|fâché|déçu|disappointed|enceinte|pregnant|mariage|wedding|décès|funeral|hôpital|hospital|merci pour tout|fier de toi|proud of you)/i;

/**
 * Token estimate, calibrated with count_tokens on real exports: chat French with emojis
 * runs 1.8 to 2.2 chars/token (much denser than prose); Arabic/Devanagari about half that.
 */
export function estimateTokens(text: string) {
  const nonLatin = (text.match(/[؀-ۿऀ-ॿ]/g) ?? []).length;
  return Math.ceil((text.length - nonLatin) / 2 + nonLatin);
}

/** Messages from the same person this close together share one line */
const BURST_MS = 3 * 60_000;
export const BURST_SEPARATOR = " ‖ ";

export function toDayBlocks(messages: Message[], opts: { merge?: boolean } = {}): DayBlock[] {
  const merge = opts.merge ?? true;
  const blocks: DayBlock[] = [];
  type Line = { sender: string; last: number; head: string; parts: string[] };
  type Day = { date: string; lines: Line[]; messages: number };
  const flush = (day: Day) => {
    const d = new Date(day.date + "T00:00:00Z");
    const text = `## ${day.date} (${WEEKDAY[d.getUTCDay()]}.)\n${day.lines.map((l) => l.head + joinParts(l.parts)).join("\n")}`;
    blocks.push({ date: day.date, text, tokens: estimateTokens(text), messages: day.messages });
  };

  let current: Day | null = null;
  for (const m of messages) {
    const date = isoDay(m.ts);
    if (!current || current.date !== date) {
      if (current) flush(current);
      current = { date, lines: [], messages: 0 };
    }
    const text = m.text.replace(/\n+/g, " / ");
    const body = m.deleted ? "[message supprimé]" : m.media ? (text ? `${text} [média]` : "[média]") : text;
    const prev = current.lines.at(-1);
    current.messages++;
    if (merge && prev && prev.sender === m.sender && m.ts - prev.last <= BURST_MS) {
      prev.parts.push(body);
      prev.last = m.ts;
    } else {
      const time = new Date(m.ts).toISOString().slice(11, 16);
      current.lines.push({ sender: m.sender, last: m.ts, head: `${time} ${m.sender}: `, parts: [body] });
    }
  }
  if (current) flush(current);
  return blocks;
}

/** "[média] ‖ [média] ‖ [média]" reads as "[média ×3]" */
function joinParts(parts: string[]) {
  const out: string[] = [];
  let media = 0;
  const flushMedia = () => {
    if (media) out.push(media > 1 ? `[média ×${media}]` : "[média]");
    media = 0;
  };
  for (const p of parts) {
    if (p === "[média]") media++;
    else {
      flushMedia();
      out.push(p);
    }
  }
  flushMedia();
  return out.join(BURST_SEPARATOR);
}

/**
 * Picks days to fit a token budget while keeping the story readable:
 * the beginning, the end, the busiest days, emotional days, then an even spread.
 * Returned in chronological order.
 */
export function sampleDays(blocks: DayBlock[], budget: number): DayBlock[] {
  const total = blocks.reduce((s, b) => s + b.tokens, 0);
  if (total <= budget) return blocks;

  const chosen = new Set<number>();
  let used = 0;
  const take = (i: number) => {
    if (chosen.has(i) || i < 0 || i >= blocks.length) return;
    // Very long single days get trimmed rather than eating the whole budget
    if (used + blocks[i].tokens > budget) return;
    chosen.add(i);
    used += blocks[i].tokens;
  };

  const edge = Math.min(5, Math.floor(blocks.length / 4));
  for (let i = 0; i < edge; i++) take(i);
  for (let i = blocks.length - edge; i < blocks.length; i++) take(i);

  const byBusy = blocks.map((b, i) => [i, b.messages] as const).sort((a, b) => b[1] - a[1]);
  for (const [i] of byBusy.slice(0, 8)) take(i);

  blocks.forEach((b, i) => {
    if (EMOTIONAL.test(b.text)) take(i);
  });

  // Even spread over the remaining timeline
  const step = Math.max(1, Math.floor(blocks.length / 60));
  for (let pass = 0; pass < step && used < budget * 0.95; pass++) {
    for (let i = pass; i < blocks.length && used < budget * 0.95; i += step) take(i);
  }

  return [...chosen].sort((a, b) => a - b).map((i) => blocks[i]);
}

/** Groups consecutive day blocks into chunks of roughly `maxTokens` each */
export function chunkDays(blocks: DayBlock[], maxTokens: number): DayBlock[][] {
  const chunks: DayBlock[][] = [];
  let current: DayBlock[] = [];
  let size = 0;
  for (const b of blocks) {
    if (size + b.tokens > maxTokens && current.length) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(truncateDay(b, maxTokens));
    size += Math.min(b.tokens, maxTokens);
  }
  if (current.length) chunks.push(current);
  return chunks;
}

function truncateDay(b: DayBlock, maxTokens: number): DayBlock {
  if (b.tokens <= maxTokens) return b;
  const keepChars = Math.floor(maxTokens * 2);
  return { ...b, text: b.text.slice(0, keepChars) + "\n[… journée tronquée]", tokens: maxTokens };
}

export function joinDays(blocks: DayBlock[]) {
  return blocks.map((b) => b.text).join("\n\n");
}
