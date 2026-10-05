import { chunkDays, joinDays, sampleDays, toDayBlocks } from "../chat/compact";
import type { ParsedChat, ReportLang } from "../chat/types";
import type { Facet } from "../portrait/compare";
import type { PortraitChat, Relation } from "../portrait/types";
import { client, DEFAULT_WRITER, FALLBACKS, mapWithConcurrency, MODELS, textOf, usageOf, type Usage } from "./pipeline";
import { INSTAGRAM_CONTEXT, LANGUAGE_NAMES, RAYAN_PERSONA_V2, reportFormat, TYPOGRAPHY } from "./prompts";
import { fixQuotes } from "./quotes";
import { styleBlock } from "./style";

// "Ton portrait": one report about the uploader, written from 2 to 5 of their conversations.
//   preview -> Sonnet on a sample of every conversation          (free, before paying)
//   notes   -> Haiku reads each long conversation in slices, looking at the uploader only
//   report  -> Opus writes one report from all of it: who they are with each person, and across them

const BUDGET = {
  /** Shared by all conversations for the free preview */
  previewSample: 36_000,
  /** A conversation this small goes to the writer whole; bigger ones are read into notes first */
  directPerChat: 45_000,
  /** And all the whole conversations together must stay under this */
  directTotal: 150_000,
  notesChunk: 80_000,
  /** Per conversation: huge chats are sampled down before the notes, so 5 of them stay affordable */
  notesPerChat: 300_000,
  /** Real days per noted conversation, so the writer hears their voices */
  rawPerChat: 12_000,
};

/** How the relation is described to the model, whatever the site language */
const RELATION_EN: Record<Relation, string> = {
  mother: "their mother",
  father: "their father",
  partner: "their partner (boyfriend / girlfriend)",
  ex: "their ex",
  crush: "a crush or situationship",
  friend: "a close friend",
  friends: "their group of friends",
  family: "their family group",
  sibling: "a brother or sister",
  work: "work (colleagues, team)",
  other: "someone else in their life",
};

export type PortraitInput = {
  lang: ReportLang;
  meName: string;
  userNote: string | null;
  chats: PortraitChat[];
  /** Messages of each conversation, same order as chats; the uploader is called meName in all of them */
  messages: ParsedChat[];
  facets: Facet[];
};

/** Every conversation merged, so quotes from any of them can be checked against the real messages */
export function mergedChat(input: PortraitInput): ParsedChat {
  return {
    participants: Object.assign({}, ...input.messages.map((m) => m.participants)),
    messages: input.messages.flatMap((m) => m.messages),
    dateOrder: "DMY",
    skippedLines: 0,
  };
}

const PORTRAIT_PERSONA = `${RAYAN_PERSONA_V2.split("Shape:")[0].replace(
  "You read people's WhatsApp conversations and tell them what you really think.",
  "You read people's conversations and tell them what you really think. This time, one person gave you several of their conversations at once (with their mother, their partner, their ex, their friends…) and asked you for ONE report about THEM.",
)}
What this report is about:
- It is a portrait of ONE person, the uploader: who they are with each person in their life, what never changes from one conversation to the other, and what they repeat without seeing it. The other people are the mirrors, never the subject.
- The magic is in the links between conversations: the same move made with their mother and with their partner, the patience they have for friends and not for their partner, the sentence they wrote to their ex and then to their new partner. Every chapter should connect at least two conversations whenever the material allows it.
- Be fair and loving, but honest: they asked to be seen. Name their real strengths as precisely as their blind spots.
- Each conversation is labelled (n, who it is to them). When you quote, the reader must always know which conversation it comes from: say it in the sentence ("avec ta mère", "à Léa") before or after the bubble.`;

function portraitShape(lang: ReportLang) {
  const colon = TYPOGRAPHY[lang].colon;
  return `Shape (headings written in the report language, invented for this person, not these English labels):
- "# " + a title that captures who they are, then an opening of 2 to 4 short paragraphs: the portrait in one image, and the promise of what you are about to show them.
- Chapter "who you are": the core truth about this person, proven across several conversations.
- Their faces: one short chapter PER conversation, in the order given ("with your mother…", "with Léa…"): who they become with that person, with one or two quotes.
- Their constants: what they do with everyone, often without knowing it (tone, habits, ways of loving, of avoiding, of apologising).
- Their contradictions: where they behave in opposite ways depending on the person, and why.
- What they repeat: a pattern that travels from one relationship to another (an ex to a partner, a parent to a partner…). If the material doesn't show one honestly, say what you see instead; never force it.
- A closing chapter, serious and personal: what you really see, what you would tell them, one sentence they will remember.
- Length: 2,400 to 3,200 words. Quoted messages use the bubble format with the sender's alias: > **Alias**${colon}message`;
}

function contextOf(input: PortraitInput) {
  const lines = input.chats.map((c, i) => {
    const others = Object.keys(input.messages[i].participants).filter((a) => a !== input.meName);
    return `- Conversation ${c.n}: with ${c.label} (${RELATION_EN[c.relation]}), on ${c.source === "instagram" ? "Instagram DMs" : "WhatsApp"}, ${c.stats.totalMessages} messages from ${c.stats.firstDate} to ${c.stats.lastDate}. Other participants (aliases in the transcript): ${others.slice(0, 10).join(", ")}.`;
  });
  return [
    "<context>",
    `The uploader is ${input.meName}. In every conversation below, their messages are signed ${input.meName}. "You" (tu, du…) always means ${input.meName}; everyone else is in the third person, by name.`,
    "The conversations:",
    ...lines,
    input.chats.some((c) => c.source === "instagram") ? `About the Instagram conversations: ${INSTAGRAM_CONTEXT}` : "",
    input.userNote ? `What ${input.meName} told you before you read: "${input.userNote}"` : "",
    `Phone numbers were replaced with [numéro], links with [lien], email addresses with [e-mail], codes, passwords and long numbers with [code] (removed for privacy, never comment on them or copy them). "[média]" means something other than text was sent. "‖" separates messages one person sent in a row (each part is its own message).`,
    "</context>",
  ]
    .filter(Boolean)
    .join("\n");
}

function factsOf(input: PortraitInput) {
  return `<facts note="Computed exactly from the full conversations, about ${input.meName} in each one. Shares are 0-1, reply times in seconds (median time ${input.meName} / the other side takes to answer after 30 min of silence), late night = 22:00-03:00. Use them as facts, never recompute them.">\n${JSON.stringify(input.facets)}\n</facts>`;
}

/** The free preview: proves Rayan read all of it, and makes them want the whole portrait */
export async function generatePortraitPreview(input: PortraitInput): Promise<{ text: string; usage: Usage }> {
  const per = Math.floor(BUDGET.previewSample / input.chats.length);
  const samples = input.messages.map((m, i) => `<conversation n="${input.chats[i].n}" with="${input.chats[i].label}">\n${joinDays(sampleDays(toDayBlocks(m.messages), per))}\n</conversation>`);
  const system = `${PORTRAIT_PERSONA}

You are now writing only the free PREVIEW of this portrait, shown before they pay. Its job is to prove you really read all their conversations and to make them need the rest.
- 250 to 400 words. Start with "# " + a title, then one sharp observation about who ${input.meName} is that connects at least two conversations, then one or two precise details from different conversations.
- At most one quoted message, verbatim, on its own line as: > **Alias**${TYPOGRAPHY[input.lang].colon}message (and say which conversation it is from).
- Numbers: only those in <facts>, exactly. You only see samples, so never count anything yourself.
- End on a cliffhanger: tease three concrete things the full portrait reveals (a contradiction, a pattern they repeat, what you would tell them), without revealing them.
- Don't mention prices or payment. ${TYPOGRAPHY[input.lang].inline} only around words copied exactly from one message; never copy "‖" or the [média] markers.

Write in ${LANGUAGE_NAMES[input.lang]}. Quoted messages stay in their original language.`;
  const response = await client().messages.create({
    model: MODELS.preview,
    max_tokens: 2_000,
    system,
    messages: [{ role: "user", content: [contextOf(input), factsOf(input), `<samples note="A sample of days from each conversation, not the whole thing.">\n${samples.join("\n\n")}\n</samples>`, `Write the preview now, to ${input.meName}.`].join("\n\n") }],
  });
  return { text: fixQuotes(textOf(response), mergedChat(input)).text, usage: usageOf(response) };
}

const PORTRAIT_NOTES_PROMPT = (me: string, label: string) => `You are a meticulous reader preparing research notes for a writer who will write a portrait of ONE person, ${me}, from several of their conversations. You read one chronological slice of their conversation with ${label}. Look at ${me} above all: the other person matters only as a mirror.

Output plain markdown with these sections, terse, no commentary outside them:
## Period
The date range and 2 sentences on what was happening between ${me} and ${label}.
## Who ${me} is here
Their tone, role and habits in this slice: how they show love or irritation, how they ask, refuse, apologise, avoid, joke, take care.
## Key moments
Up to 8 bullets: date, what ${me} did or said, why it reveals something about them.
## Best quotes from ${me}
Up to 12 bullets: date, exact quote copied VERBATIM in its original language (never translate or paraphrase), a few words on what it shows.
## Best quotes from the others
Up to 5 bullets, same format: what the others say to or about ${me} that reveals how they see them.

Write notes in English except quotes. Precision over volume. Never invent anything.`;

/** Reads the long conversations in slices, looking at the uploader. Short ones get no notes (the writer reads them whole). */
export async function portraitNotes(input: PortraitInput, onProgress?: (done: number, total: number) => void): Promise<{ notes: string[][]; usage: Usage[] }> {
  const plan = planReading(input);
  const jobs = input.messages.flatMap((m, i) =>
    plan[i] === "whole" ? [] : chunkDays(sampleDays(toDayBlocks(m.messages), BUDGET.notesPerChat), BUDGET.notesChunk).map((chunk, k, all) => ({ i, k, of: all.length, chunk })),
  );
  let done = 0;
  const results = await mapWithConcurrency(jobs, 16, async (job) => {
    const ask = (model: string) =>
      client().messages.create({
        model,
        max_tokens: 3_500,
        system: PORTRAIT_NOTES_PROMPT(input.meName, input.chats[job.i].label),
        messages: [{ role: "user", content: `${contextOf(input)}\n\n<slice conversation="${input.chats[job.i].n}" index="${job.k + 1}" of="${job.of}">\n${joinDays(job.chunk)}\n</slice>` }],
      });
    // Sonnet, not Haiku: in a portrait the notes are most of what the writer knows about long chats,
    // and Haiku's slips (who said what, what an event was) ended up as misreadings. A slice Sonnet
    // declines (intimate content) is read by Haiku instead, so one slice never sinks the portrait.
    let response = await ask(MODELS.preview);
    if (response.stop_reason === "refusal") response = await ask(MODELS.reader);
    onProgress?.(++done, jobs.length);
    return { ...job, text: `# Slice ${job.k + 1}/${job.of}\n${response.stop_reason === "refusal" ? "(slice not readable)" : textOf(response)}`, usage: usageOf(response) };
  });
  const notes = input.messages.map((_, i) => results.filter((r) => r.i === i).sort((a, b) => a.k - b.k).map((r) => r.text));
  return { notes, usage: results.map((r) => r.usage) };
}

/** Which conversations fit whole in the writer's prompt (the smallest first), the rest are read into notes */
export function planReading(input: PortraitInput): ("whole" | "notes")[] {
  const sizes = input.messages.map((m) => toDayBlocks(m.messages).reduce((s, b) => s + b.tokens, 0));
  const plan: ("whole" | "notes")[] = sizes.map(() => "notes");
  let total = 0;
  for (const i of sizes.map((_, i) => i).sort((a, b) => sizes[a] - sizes[b])) {
    if (sizes[i] <= BUDGET.directPerChat && total + sizes[i] <= BUDGET.directTotal) {
      plan[i] = "whole";
      total += sizes[i];
    }
  }
  return plan;
}

/** Streams the portrait. Needs the notes of the long conversations (portraitNotes), [] for whole ones. */
export function streamPortrait(input: PortraitInput, notes: string[][]) {
  const plan = planReading(input);
  const parts = [contextOf(input), factsOf(input)];
  input.messages.forEach((m, i) => {
    const c = input.chats[i];
    const head = `<conversation n="${c.n}" with="${c.label}" relation="${RELATION_EN[c.relation]}">`;
    const blocks = toDayBlocks(m.messages);
    if (plan[i] === "whole") parts.push(`${head}\n<transcript note="The complete conversation.">\n${joinDays(blocks)}\n</transcript>\n</conversation>`);
    else
      parts.push(
        `${head}\n<reading_notes note="Notes from a reader who went through the whole conversation, looking at ${input.meName}.">\n${(notes[i] ?? []).join("\n\n")}\n</reading_notes>\n<raw_excerpts note="Real days, to hear their voices and quote exactly.">\n${joinDays(sampleDays(blocks, BUDGET.rawPerChat))}\n</raw_excerpts>\n</conversation>`,
      );
  });
  parts.push(`Write ${input.meName}'s portrait now: one report about them, drawing on every conversation.`);
  const system = [PORTRAIT_PERSONA, portraitShape(input.lang), reportFormat(input.lang), styleBlock(), `Write the entire report in ${LANGUAGE_NAMES[input.lang]}. Quoted messages stay in their original language.`].join("\n\n");
  return client().beta.messages.stream({
    model: DEFAULT_WRITER.model,
    max_tokens: 32_000,
    output_config: { effort: DEFAULT_WRITER.effort },
    // On a policy decline, the API retries on a fallback model inside the same call
    betas: ["server-side-fallback-2026-06-01"],
    fallbacks: FALLBACKS,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: parts.join("\n\n") }],
  });
}
