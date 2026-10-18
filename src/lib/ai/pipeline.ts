import Anthropic from "@anthropic-ai/sdk";
import { chunkDays, joinDays, sampleDays, toDayBlocks, type DayBlock } from "../chat/compact";
import type { ChatStats } from "../chat/stats";
import type { ChatKind, ParsedChat, ReportLang } from "../chat/types";
import { NOTES_SYSTEM_PROMPT, contextBlock, previewSystemPrompt, reportSystemPrompt } from "./prompts";
import { fixQuotes } from "./quotes";
import { styleBlock } from "./style";

// Pipeline (cost model in README):
//   preview  -> small model on a ~25k-token sample           (runs for every upload, must stay cheap)
//   notes    -> small model reads the whole chat in slices   (only after payment)
//   report   -> strong model writes from notes + stats + raw excerpts (only after payment)
// Short chats skip the notes step: the writer reads the transcript directly.

export const MODELS = {
  writer: process.env.RAYAN_WRITER_MODEL ?? "claude-opus-5-5",
  reader: process.env.RAYAN_READER_MODEL ?? "claude-haiku-5-5",
  /** Free preview, every language: Haiku mixed up who's who and invented facts (judge 2/10 vs Sonnet's far better) */
  preview: process.env.RAYAN_PREVIEW_MODEL ?? "claude-sonnet-5-5",
  /** Small side tasks (follow-up topic ideas) */
  small: process.env.RAYAN_SMALL_MODEL ?? "claude-haiku-5-5",
};

// In real tokens (see estimateTokens). Before the recalibration these were ~30 % larger than
// their numbers said; the values below keep what each step actually received.
const BUDGET = {
  previewSample: 35_000,
  /** Below this, the writer gets the full transcript and no notes step runs */
  directTranscript: 200_000,
  notesChunk: 80_000,
  /** Huge chats are sampled down to this before the notes step, so cost stays flat (~100k+ messages) */
  notesTotal: 1_000_000,
  writerRawExcerpts: 80_000,
};

// $ per million tokens (input, output). Used only for logging.
const PRICES: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-4-5": [1, 5],
  // Under 100k-token prompts ($0.50 / $2.50 above: never reached, slices are 80k)
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-fable-5-1": [10, 50],
  // Fallbacks when the writer declines a chat (see FALLBACKS)
  "claude-opus-5": [5, 25],
  "claude-opus-4-8": [5, 25],
  "claude-haiku-4-5-20251001": [1, 5],
};

export type Usage = { model: string; input: number; output: number; costUsd: number };

export type WriterConfig = {
  model: string;
  effort: "low" | "medium" | "high" | "xhigh" | "max";
  /** Opus fast mode: up to 2.5x faster output, 2x the price */
  fast: boolean;
  /** Sonnet 5.5 only: skip thinking so the first words arrive immediately */
  noThinking?: boolean;
  /** Persona version (prompts.ts) */
  prompt?: "v1" | "v2" | "v3";
};

export const DEFAULT_WRITER: WriterConfig = {
  model: MODELS.writer,
  // Chosen from evals (evals/README.md): low effort keeps quality and cuts the wait before the first word
  effort: (process.env.RAYAN_WRITER_EFFORT as WriterConfig["effort"]) ?? "low",
  fast: process.env.RAYAN_WRITER_FAST === "1",
  prompt: "v2",
};

const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-1"]);
/**
 * When the writer declines a chat (policy decline on intimate content), the API retries on these, in
 * order, inside the same call. Opus 5 first: the "default" chain went to the older Opus 4.8, which
 * misread more and wrote less well.
 */
export const FALLBACKS = [{ model: "claude-opus-5" }, { model: "claude-opus-4-8" }];
const FAST_MODELS = new Set(["claude-opus-5-5"]);

export type ReportInput = {
  chat: ParsedChat;
  stats: ChatStats;
  kind: ChatKind;
  lang: ReportLang;
  uploaderAlias: string | null;
  userNote: string | null;
};

/**
 * Per-model request settings for the 5.x Sonnet and Haiku, which think by default. Thinking came out of
 * the same max_tokens and cut answers short: 48 of 60 free previews stopped mid-sentence (some after one
 * line), and reading notes on a long slice came back empty. So:
 * - think: a short think at low effort, with room left to write the whole answer (previews);
 * - no think: straight to the answer (notes, small tasks).
 */
export function tune<T extends { model: string; max_tokens: number; output_config?: object }>(params: T, think = true): T {
  const m = params.model;
  if (!m.startsWith("claude-haiku-5") && !m.startsWith("claude-sonnet-5")) return params;
  if (!think) return { ...params, thinking: { type: m.startsWith("claude-sonnet-5") ? "between_tools" : "disabled" } };
  return { ...params, max_tokens: Math.max(params.max_tokens, 8_000), output_config: { ...(params.output_config ?? {}), effort: "low" } };
}

/** An answer cut by max_tokens is never shown silently */
export function warnIfCut(message: { stop_reason: string | null; model: string }, what: string) {
  if (message.stop_reason === "max_tokens") console.error("answer cut by max_tokens", what, message.model);
}

let anthropic: Anthropic | null = null;
export const client = () => (anthropic ??= new Anthropic());

const ctx = (input: ReportInput) =>
  contextBlock({
    ...input,
    participants: input.chat.participants,
    source: input.chat.source,
    rayanInChat: Object.keys(input.chat.participants).some((a) => /^rayan\b/i.test(a)) || input.chat.messages.some((m) => /\brayan\b/i.test(m.text)),
  });

/** `hook` (default since 10 Oct 2026): the preview opens questions and keeps the meaning for the report */
export async function generatePreview(input: ReportInput, opts: { hook?: boolean } = { hook: true }): Promise<{ text: string; usage: Usage }> {
  const sample = sampleDays(toDayBlocks(input.chat.messages), BUDGET.previewSample);
  const messages: Anthropic.MessageParam[] = [
    {
      role: "user",
      content: [
        ctx(input),
        statsBlock(input.stats),
        `<excerpts note="A sample of days from the conversation, not the whole chat.">\n${joinDays(sample)}\n</excerpts>`,
        input.uploaderAlias ? `Write the preview now, to ${input.uploaderAlias} ("tu"/"you" is ${input.uploaderAlias}, nobody else).` : `Write the preview now.`,
      ].join("\n\n"),
    },
  ];
  const model = MODELS.preview;
  const ask = () => client().messages.create(tune({ model, max_tokens: 2_000, system: previewSystemPrompt(input.lang, opts), messages }));

  // The preview model only sees a sample, so it tends to invent counts ("88 fois"):
  // any number not in the stats gets one rewrite.
  let response = await ask();
  warnIfCut(response, "preview");
  let text = textOf(response);
  const usage = [usageOf(response)];
  const invented = inventedNumbers(text, input.stats);
  if (invented.length) {
    messages.push(
      { role: "assistant", content: text },
      {
        role: "user",
        content: `These numbers are not in <stats>, you counted them from a sample, so they are wrong: ${invented.join(", ")}. Rewrite the whole preview without them (say "often" or "all the time" in the preview's language, or use a number that IS in <stats>). Keep everything else as it was, the ending included. Output only the preview.`,
      },
    );
    response = await ask();
    text = textOf(response);
    usage.push(usageOf(response));
  }
  const total = usage.reduce((a, u) => ({ ...a, input: a.input + u.input, output: a.output + u.output, costUsd: a.costUsd + u.costUsd }));
  return { text: fixQuotes(text, input.chat).text, usage: total };
}

// Day numbers of written dates ("le 16 novembre", "16 de mayo", "16. März", "March 16") are dates, not counts:
// flagging them cost a rewrite that dropped the date the preview's last paragraph is built on
const MONTHS = [
  "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre",
  "january|february|march|april|may|june|july|august|september|october|november|december",
  "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre",
  "janeiro|fevereiro|março|maio|junho|julho|setembro|outubro|novembro|dezembro",
  "gennaio|febbraio|aprile|maggio|giugno|luglio|settembre|ottobre|dicembre",
  "januar|februar|märz|juni|juli|oktober|dezember",
  "ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık",
].join("|");
const WRITTEN_DATE = new RegExp(`(?<!\\d)\\d{1,2}(?:er|st|nd|rd|th|\\.)?\\s+(?:(?:de|of)\\s+)?(?:${MONTHS})(?!\\p{L})|(?:${MONTHS})\\s+\\d{1,2}(?!\\d)`, "giu");

/** Numbers in the text that don't appear in the stats (years, times, dates and tiny numbers are ignored). */
export function inventedNumbers(text: string, stats: ChatStats) {
  const allowed = new Set<string>();
  const add = (n: number) => {
    allowed.add(String(n));
    allowed.add(String(Math.round(n)));
  };
  JSON.stringify(stats, (_k, v) => {
    if (typeof v === "number") {
      add(v);
      if (v > 0 && v <= 1) add(v * 100); // shares shown as percentages
    }
    if (typeof v === "string") for (const m of v.match(/\d+/g) ?? []) allowed.add(String(+m));
    return v;
  });
  const found = new Set<string>();
  // Strip times (21:45) and dates first, then grab numbers written like 1 304 / 1,304 / 12.5
  const cleaned = text.replace(/\d{1,2}[h:]\d{2}/g, " ").replace(/\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/g, " ").replace(WRITTEN_DATE, " ");
  for (const m of cleaned.match(/\d[\d\s\u202f\u00a0.,]*\d|\d/g) ?? []) {
    const raw = m.replace(/[\s\u202f\u00a0]/g, "");
    const value = raw.includes(",") && !raw.includes(".") && raw.split(",")[1]?.length !== 3 ? raw.replace(",", ".") : raw.replace(/[.,](?=\d{3}\b)/g, "");
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 12 || (n >= 1990 && n <= 2035 && Number.isInteger(n))) continue;
    if (!allowed.has(String(n)) && !allowed.has(String(Math.round(n)))) found.add(m.trim());
  }
  return [...found];
}

/** Reads the whole chat in slices with the small model. Returns one notes document per slice. */
export async function extractNotes(
  input: ReportInput,
  onProgress?: (done: number, total: number) => void,
): Promise<{ notes: string[]; usage: Usage[] }> {
  const days = sampleDays(toDayBlocks(input.chat.messages), BUDGET.notesTotal);
  const chunks = chunkDays(days, BUDGET.notesChunk);
  const context = ctx(input);
  let done = 0;

  // All slices at once: the notes step is on the critical path of the report
  const results = await mapWithConcurrency(chunks, 20, async (chunk, i) => {
    const response = await client().messages.create(
      tune({
        model: MODELS.reader,
        // Haiku 5.5 writes fuller notes than 4.5 did: 4 000 cut 3 slices out of 13
        max_tokens: 8_000,
        system: NOTES_SYSTEM_PROMPT,
        messages: [
          {
            role: "user",
            content: `${context}\n\n<slice index="${i + 1}" of="${chunks.length}">\n${joinDays(chunk)}\n</slice>`,
          },
        ],
      }, false),
    );
    warnIfCut(response, "notes");
    onProgress?.(++done, chunks.length);
    return { notes: `# Slice ${i + 1}/${chunks.length}\n${textOf(response)}`, usage: usageOf(response) };
  });

  return { notes: results.map((r) => r.notes), usage: results.map((r) => r.usage) };
}

/** Streams the full report. Call `.on("text", …)` for deltas and `await finalMessage()` at the end. */
export async function streamReport(
  input: ReportInput,
  opts: {
    onNotesProgress?: (done: number, total: number) => void;
    writer?: WriterConfig;
    /** Reading notes from an earlier run on the same chat (evals reuse them across writers) */
    notes?: string[];
    /** Follow-up report: what the reader wants explored, and what was already said */
    followUp?: { request: string; previousReports: string[] };
    /** The free preview the reader saw before paying: when it stops mid-sentence (see endsOnCut), the report opens by finishing it */
    preview?: string | null;
  } = {},
) {
  const writer = opts.writer ?? DEFAULT_WRITER;
  const blocks = toDayBlocks(input.chat.messages);
  const totalTokens = blocks.reduce((s, b) => s + b.tokens, 0);
  const notesUsage: Usage[] = [];
  let usedNotes: string[] | null = null;
  const parts = [ctx(input), statsBlock(input.stats)];

  if (totalTokens <= BUDGET.directTranscript) {
    parts.push(`<transcript note="The complete conversation.">\n${joinDays(blocks)}\n</transcript>`);
  } else {
    let notes = opts.notes;
    if (!notes) {
      const extracted = await extractNotes(input, opts.onNotesProgress);
      notesUsage.push(...extracted.usage);
      notes = extracted.notes;
    }
    usedNotes = notes;
    parts.push(`<reading_notes note="Notes taken by a reader who went through the whole chat, slice by slice, in order.">\n${notes.join("\n\n")}\n</reading_notes>`);
    parts.push(rawExcerpts(blocks));
  }
  if (opts.followUp) {
    parts.push(
      `<previous_reports note="Reports you already wrote about this chat. The reader has read them.">\n${opts.followUp.previousReports.join("\n\n---\n\n")}\n</previous_reports>`,
      `<follow_up_request>\n${opts.followUp.request}\n</follow_up_request>`,
      "Write a NEW, deeper report entirely focused on the follow-up request. Don't repeat what the previous reports said: bring new evidence, new angles, new conclusions. Same voice, same format (title, chapters, bubbles), 1,200 to 1,800 words.",
    );
  } else {
    // Buyers paid to read what the preview cut on: it goes in the user turn, the cached system prompt stays shared
    if (opts.preview && endsOnCut(opts.preview)) {
      parts.push(
        `<free_preview note="What the reader read for free before paying. It stopped mid-sentence on purpose, right before its key point.">\n${opts.preview.trim()}\n</free_preview>`,
        "The reader already read this free preview, which stopped mid-sentence on purpose. Open the report by finishing that exact thought: right after the title, your first paragraph picks up the moment where the preview stopped (in a few words, so the report also reads on its own) and says plainly what it was cutting to and what it means. Never mention the preview itself: you wrote it too, and the report reads as one piece. Take it from the conversation itself and never invent anything to fit the preview: if the chat shows that moment differently, tell what really happened. Then go on with the full report as usual (your opening image comes after); what the preview touched on can come back deeper, never copied word for word.",
      );
    }
    parts.push("Write the full report now.");
  }

  const fast = writer.fast && FAST_MODELS.has(writer.model);
  const withFallback = FALLBACK_MODELS.has(writer.model);
  const stream = client().beta.messages.stream({
    model: writer.model,
    max_tokens: 32_000,
    output_config: { effort: writer.effort },
    // On a policy decline, the API retries on a fallback model inside the same call
    betas: [
      ...(withFallback ? ["server-side-fallback-2026-06-01"] : []),
      ...(fast ? ["fast-mode-2026-02-01"] : []),
    ],
    ...(withFallback ? { fallbacks: FALLBACKS } : {}),
    ...(fast ? { speed: "fast" as const } : {}),
    ...(writer.noThinking && writer.model === "claude-sonnet-5-5" ? { thinking: { type: "between_tools" as const } } : {}),
    system: [{ type: "text", text: reportSystemPrompt(input.lang, writer.prompt, writer.prompt === "v1" ? "" : styleBlock()), cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: parts.join("\n\n") }],
  });

  return { stream, notesUsage, notes: usedNotes };
}

/**
 * Hook previews since 18 Oct 2026 stop mid-sentence: their last paragraph ends with "…". Older previews end on a
 * list of teasers, and the writer is only told to finish a real cut.
 */
export function endsOnCut(preview: string) {
  const last = preview.trim().split(/\n\s*\n/).at(-1)?.trim() ?? "";
  return !/^([-*•]\s|\d+[.)]\s|>|#)/.test(last) && /(…|\.\.\.)[\s*_»"”)]*$/.test(last);
}

export type FollowUpTopic = { emoji: string; title: string; description: string };

const TOPICS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["topics"],
  properties: {
    topics: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["emoji", "title", "description"],
        properties: { emoji: { type: "string" }, title: { type: "string" }, description: { type: "string" } },
      },
    },
  },
};

/** Three personalised deep-dive ideas shown under a finished report (cheap model). */
export async function suggestFollowUps(report: string, lang: ReportLang): Promise<{ topics: FollowUpTopic[]; usage: Usage }> {
  const response = await client().messages.create(tune({
    model: MODELS.small,
    max_tokens: 1_500,
    output_config: { format: { type: "json_schema", schema: TOPICS_SCHEMA } },
    system: `You suggest follow-up deep-dive reports to someone who just read a report about their WhatsApp chat. Propose exactly 3 topics that report only touched on and that this reader would be dying to explore next: specific to these people (names, events, places), intriguing, never generic. Title: max 8 words, ends with one fitting emoji in the "emoji" field (not in the title). Description: one sentence, max 22 words, promising what they will learn. Write in ${LANGUAGE_NAMES_SHORT[lang]}, speaking to the reader as "tu"/"you".${lang === "fr" ? ' In French, call it "la conversation" or "la conv", never "le chat".' : ""}`,
    messages: [{ role: "user", content: `<report>\n${report}\n</report>` }],
  }, false));
  const parsed = JSON.parse(textOf(response)) as { topics: FollowUpTopic[] };
  return { topics: parsed.topics.slice(0, 3), usage: usageOf(response) };
}

const LANGUAGE_NAMES_SHORT: Record<ReportLang, string> = {
  fr: "French",
  en: "English",
  es: "Spanish",
  pt: "Brazilian Portuguese",
  it: "Italian",
  de: "German",
  tr: "Turkish",
  ar: "Arabic",
};

export function usageOf(message: {
  model: string;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens?: number | null;
    cache_creation_input_tokens?: number | null;
    speed?: string | null;
  };
}): Usage {
  const [baseIn, baseOut] = PRICES[message.model] ?? [0, 0];
  const mult = message.usage.speed === "fast" ? 2 : 1;
  const [inPrice, outPrice] = [baseIn * mult, baseOut * mult];
  const u = message.usage;
  const input = u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
  const costUsd =
    (u.input_tokens * inPrice +
      (u.cache_read_input_tokens ?? 0) * inPrice * 0.1 +
      (u.cache_creation_input_tokens ?? 0) * inPrice * 1.25 +
      u.output_tokens * outPrice) /
    1_000_000;
  return { model: message.model, input, output: u.output_tokens, costUsd: Math.round(costUsd * 10_000) / 10_000 };
}

export function statsBlock(stats: ChatStats) {
  // Monthly volume is the most useful series for spotting eras; the rest is summarized per person
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- daily is too big for the prompt
  const { monthly, hours, weekdays, daily, ...rest } = stats;
  return `<stats note="Computed exactly from the full chat. Times are the chat's local time.">\n${JSON.stringify(
    { ...rest, monthlyMessages: monthly, messagesByHour: hours, messagesByWeekdayMonToSun: weekdays },
  )}\n</stats>`;
}

function rawExcerpts(blocks: DayBlock[]) {
  const sample = sampleDays(blocks, BUDGET.writerRawExcerpts);
  return `<raw_excerpts note="A sample of real days, so you can hear their voices and quote exactly.">\n${joinDays(sample)}\n</raw_excerpts>`;
}

export function textOf(message: Anthropic.Message) {
  if (message.stop_reason === "refusal") throw new Error("Le modèle a refusé de traiter cette conversation.");
  return message.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

export async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}
