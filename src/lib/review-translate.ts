import "server-only";
import { createHash } from "node:crypto";
import { LANGUAGE_NAMES } from "./ai/prompts";
import { client, MODELS, textOf, tune } from "./ai/pipeline";
import { db } from "./store";
import type { Locale } from "@/i18n/locales";

// Customer reviews on the home page, read in the visitor's site language: the review's own language
// is detected once (reviews.lang), translations are written by Haiku on first request and kept in storage.

const BUCKET = "chats";

/** ISO 639-1 code of the language a review is written in, or null if unsure */
export async function detectReviewLang(text: string): Promise<string | null> {
  const res = await client().messages.create(tune({
    model: MODELS.small,
    max_tokens: 5,
    system: "You identify the language of a short customer review. Answer with its ISO 639-1 code only (fr, en, es, it, pt, de, tr…), lowercase, nothing else.",
    messages: [{ role: "user", content: text.slice(0, 600) }],
  }, false));
  const code = textOf(res).trim().toLowerCase().slice(0, 2);
  return /^[a-z]{2}$/.test(code) ? code : null;
}

const NAMES: Record<Locale, string> = {
  fr: LANGUAGE_NAMES.fr,
  en: LANGUAGE_NAMES.en,
  es: LANGUAGE_NAMES.es,
  it: LANGUAGE_NAMES.it,
  pt: LANGUAGE_NAMES.pt,
  de: LANGUAGE_NAMES.de,
  tr: LANGUAGE_NAMES.tr,
};

/** The review in the visitor's language, cached per text version and language */
export async function translateReview(review: { id: string; text: string }, to: Locale): Promise<string> {
  const hash = createHash("sha256").update(review.text).digest("hex").slice(0, 12);
  const key = `review-translations/${review.id}/${hash}-${to}.txt`;
  const cached = await db().storage.from(BUCKET).download(key);
  if (cached.data) return await cached.data.text();

  const res = await client().messages.create(tune({
    model: MODELS.small,
    max_tokens: 600,
    system: `You translate a short customer review of Rayan (an app that reads your chats and writes you a report) into ${NAMES[to].split(",")[0]}. Keep the reviewer's tone, slang level, emojis and punctuation; translate naturally, not word for word. Output the translation only, no quotes, no notes.`,
    messages: [{ role: "user", content: review.text }],
  }, false));
  const text = textOf(res).trim();
  if (!text) throw new Error("empty translation");
  await db().storage.from(BUCKET).upload(key, new Blob([text], { type: "text/plain" }), { upsert: true });
  return text;
}
