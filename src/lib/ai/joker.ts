import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { joinDays, toDayBlocks } from "../chat/compact";
import type { ParsedChat } from "../chat/types";
import type { ChatRecord } from "../store";
import type { JokerAnswer, JokerInput, JokerMode } from "../joker/types";
import { client, MODELS, statsBlock, textOf, tune, usageOf, warnIfCut, type Usage } from "./pipeline";
import { contextBlock, LANGUAGE_NAMES, TYPOGRAPHY } from "./prompts";
import { fixQuotes } from "./quotes";

// The Joker: someone who bought the report about a chat pastes a message (theirs to answer, or their own
// draft) and Rayan, who already read the whole chat, says how it will be read and what to send.
// Sonnet 5.5 at low effort; the chat context (report, stats, latest weeks word for word) is a cached
// prefix, so a second Joker on the same chat within minutes costs a fraction of the first.

/** The latest days of the chat, word for word, up to this many tokens */
const RECENT_TOKENS = 12_000;

const OPTION = {
  type: "object",
  properties: { tone: { type: "string" }, text: { type: "string" }, why: { type: "string" } },
  required: ["tone", "text", "why"],
  additionalProperties: false,
} as const;

const SCHEMAS = {
  reply: {
    type: "object",
    properties: {
      meaning: { type: "string" },
      options: { type: "array", items: OPTION },
      best: { type: "integer" },
      timing: { type: "string" },
      caution: { type: "string" },
    },
    required: ["meaning", "options", "best", "timing", "caution"],
    additionalProperties: false,
  },
  send: {
    type: "object",
    properties: {
      verdict: { type: "string", enum: ["send", "tweak", "dont"] },
      headline: { type: "string" },
      reading: { type: "string" },
      rewrite: { type: "string" },
      why: { type: "string" },
      timing: { type: "string" },
      caution: { type: "string" },
    },
    required: ["verdict", "headline", "reading", "rewrite", "why", "timing", "caution"],
    additionalProperties: false,
  },
} as const;

/** The same for both modes and every Joker of a language: part of the cached prefix */
function system(record: ChatRecord) {
  const lang = record.lang;
  const me = record.uploaderAlias ?? "the reader";
  return `You are Rayan. You already read this whole conversation and wrote the report below for ${me}. Now ${me} needs you on one message, right now, like a sharp friend who knows the whole story.

How you work:
- Everything you say is backed by THIS chat: their habits, how the other person reacted before in similar moments, their reply times, the words they use. Refer to real moments (a date, a recurring phrase) when it helps, and only ones you can see in the report, the stats or the transcript: never invent a date, a count or a quote. Numbers only from <stats> or that you can count in the transcript.
- Talk to ${me} as "tu"/"you". The others in the third person, by name.
- Short and concrete. No therapy talk, no diagnosis, no lecture.
- Messages you suggest are ready to paste: in the language of the conversation, written the way ${me} actually texts in this chat (length, casing, punctuation, emojis or not, slang). Never longer than needed.
- Timing: use <stats> (when the other person replies fastest, hours they are active) for one practical line; "" if the chat says nothing useful.
- You are on ${me}'s side and give them what they actually want. Real relationships are messy: winning someone back, insisting, relaunching, playing it cool, making them a bit jealous, leaving them on read, having the last word, all fair game. No moralizing, no therapy talk, no watered-down "communicate your feelings" options when that's not what they want, no warnings nobody asked for. Your options must be ones they'd actually send.
- Only a few hard lines: no threats, no blackmail, no exposing private messages or photos, no harassing someone who has clearly and repeatedly said no, nothing violent. If that's what is asked, say it in one plain sentence in "caution" and give the strongest option that stays on this side of the line.
- "caution": "" almost always. Only for a hard line above, or when the messages show real danger (fear, threats, violence): then one sentence, no lecture.
- Your own words in ${LANGUAGE_NAMES[lang].split(",")[0]}.${lang === "fr" ? ' Call it "la conv" or "la conversation", never "le chat".' : ""} ${TYPOGRAPHY[lang].inline} only around words copied exactly from a message.

Two kinds of request:
A) <their_message>: the other person wrote something and ${me} doesn't know what to answer.
- "meaning": what they really mean or want, in 2-4 sentences, backed by the history.
- "options": exactly 3 replies with clearly different tones (e.g. light, honest, distant), each with a one-sentence "why" saying what it will likely trigger, based on how they reacted before. "tone" is one word.
- "best": the index (0-2) of the one you'd send, given what ${me} wants.
B) <draft>: ${me} wrote a message and hesitates to send it.
- "verdict": "send" (good as is), "tweak" (right idea, wrong way) or "dont" (will backfire, or not the moment).
- "headline": 2-6 words saying why.
- "reading": how the other person will most likely read it and react, in 2-4 sentences, backed by the history.
- "rewrite": your better version, ready to paste; "" when the verdict is "send".
- "why": one sentence on what your version changes (or why it's fine as is).`;
}

/** The chat as context: who is who, the report, the exact stats, and the latest weeks word for word */
function context(record: ChatRecord, chat: ParsedChat) {
  const days = toDayBlocks(chat.messages);
  const recent: typeof days = [];
  let tokens = 0;
  for (let i = days.length - 1; i >= 0 && tokens + days[i].tokens <= RECENT_TOKENS; i--) {
    recent.unshift(days[i]);
    tokens += days[i].tokens;
  }
  return [
    contextBlock({ ...record, participants: record.participants, source: record.stats.source }),
    statsBlock(record.stats),
    `<report note="The report you wrote about this chat.">\n${record.report}\n</report>`,
    `<latest_messages note="The last days of the chat, word for word, up to the export date ${chat.messages.at(-1) ? new Date(chat.messages.at(-1)!.ts).toISOString().slice(0, 10) : ""}.">\n${joinDays(recent)}\n</latest_messages>`,
  ].join("\n\n");
}

function ask(record: ChatRecord, mode: JokerMode, input: JokerInput) {
  const me = record.uploaderAlias ?? "the reader";
  return [
    `Today is ${new Date().toISOString().slice(0, 10)}.`,
    input.recent ? `<since_export note="Messages ${me} pasted, exchanged after the export.">\n${input.recent}\n</since_export>` : "",
    mode === "reply" ? `<their_message>\n${input.message}\n</their_message>` : `<draft note="What ${me} is about to send.">\n${input.message}\n</draft>`,
    input.goal ? `<goal note="What ${me} wants out of it.">\n${input.goal}\n</goal>` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function playJoker(record: ChatRecord, chat: ParsedChat, mode: JokerMode, input: JokerInput): Promise<{ answer: JokerAnswer; usage: Usage }> {
  const params = tune({
    model: MODELS.preview,
    max_tokens: 2_000,
    output_config: { format: { type: "json_schema", schema: SCHEMAS[mode] } },
    system: system(record),
    messages: [
      {
        role: "user",
        content: [
          // The chat's context is the same for every Joker on it: cached
          { type: "text", text: context(record, chat), cache_control: { type: "ephemeral" } },
          { type: "text", text: ask(record, mode, input) },
        ],
      },
    ],
  } as Anthropic.MessageCreateParamsNonStreaming);
  const response = await client().messages.create(params);
  warnIfCut(response, "joker");
  const raw = JSON.parse(textOf(response));
  // Every «quote» checked against the real messages, like in the reports
  const check = (s: string) => (s ? fixQuotes(s, chat).text : s);
  const answer: JokerAnswer =
    mode === "reply"
      ? {
          mode,
          meaning: check(raw.meaning),
          options: (raw.options as { tone: string; text: string; why: string }[]).slice(0, 3).map((o) => ({ tone: o.tone, text: o.text, why: check(o.why) })),
          best: Math.min(Math.max(Number(raw.best) || 0, 0), 2),
          timing: raw.timing ?? "",
          caution: raw.caution ?? "",
        }
      : {
          mode,
          verdict: raw.verdict,
          headline: raw.headline,
          reading: check(raw.reading),
          rewrite: raw.verdict === "send" ? "" : raw.rewrite,
          why: check(raw.why),
          timing: raw.timing ?? "",
          caution: raw.caution ?? "",
        };
  return { answer, usage: usageOf(response) };
}
