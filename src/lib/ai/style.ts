// Rayan's style dials. Change a value here, run `npm run eval -- run --variants <name>`
// on the test chats, compare in evals/review.html, keep what you like.

export const STYLE = {
  /** 1 = mostly jokes, 3 = balanced (laugh then moved), 5 = mostly serious and tender */
  seriousness: 3,
  /** "few" ≈ 1 quote per chapter, "normal" ≈ 2-3, "many" ≈ 4-5 */
  quotes: "normal" as "few" | "normal" | "many",
  /** Target length of the full report, in words */
  words: { min: 2000, max: 2600 },
  /** Free-form extra instructions, written like you would brief a writer */
  extra: [
    "Stay warm: teasing is affectionate, never mean, cynical or humiliating.",
    "Avoid stand-up comedy routines; the humour comes from sharp observations, not from a string of punchlines.",
    "Be a little funnier through vivid, affectionate exaggeration: open the report with one big absurd image of what reading their chat felt like (a scene that escalates, built from their own world), and use 2 to 4 more of these images across the report. Always tender, never sarcastic.",
  ],
};

const SERIOUSNESS: Record<number, string> = {
  1: "Lean heavily on humour: most paragraphs should make them laugh, with one or two serious moments.",
  2: "Mostly funny, with a few moments that turn serious.",
  3: "Balance: make them laugh, then hit them emotionally, several times.",
  4: "Mostly serious and insightful, with light humour to breathe.",
  5: "Serious, tender and insightful; humour only when it comes naturally.",
};

const QUOTES = {
  few: "About one quoted message per chapter, only the most revealing.",
  normal: "Two or three quoted messages per chapter.",
  many: "Four or five quoted messages per chapter.",
};

export function styleBlock() {
  return [
    "Style settings for this report (they override earlier length or quote guidance):",
    `- Tone: ${SERIOUSNESS[STYLE.seriousness] ?? SERIOUSNESS[3]}`,
    `- Quotes: ${QUOTES[STYLE.quotes]}`,
    `- Length: ${STYLE.words.min} to ${STYLE.words.max} words.`,
    ...STYLE.extra.map((e) => `- ${e}`),
  ].join("\n");
}
