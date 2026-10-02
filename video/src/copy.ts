// Every word on screen, in both languages. The fake report and chat are demo content.

export type Lang = "fr" | "en";

export const COPY = {
  fr: {
    hook: [
      { me: false, text: "t'es où ?" },
      { me: true, text: "comme ça, à 1h du mat ?" },
      { me: false, text: "bon ok tu me manques" },
      { me: true, text: "ne me fais pas le « ok »" },
    ],
    other: "Yanis",
    headline: ["Et si quelqu'un", "lisait", "VRAIMENT", "votre conv ?"],
    name: "Rayan",
    tagline: ["Il a", "tout lu.", "Il sait."],
    fileKind: "Export WhatsApp",
    messagesRead: "messages lus",
    stats: [
      { label: "Qui écrit en premier", value: 72, suffix: " %", sub: "Toi. Toujours toi." },
      { label: "Jour record", value: 1304, suffix: "", sub: "messages le 25 nov." },
      { label: "Plus long silence", value: 143, suffix: " j", sub: "et un « hey stranger »" },
      { label: "Pic à", value: 1, suffix: "h du mat", sub: "les vraies conversations" },
    ],
    kicker: "RAYAN · RAPPORT",
    title: "« Comme ça », à 1h du matin",
    chapter: "CHAPITRE",
    chapters: ["Qui écrit en premier", "La semaine où tout a basculé", "Le verdict"],
    para: "Tu écris en premier 72 % du temps. Lui répond… quand il a fini sa partie.",
    quote: "bon ok tu me manques",
    highlight: "Il ne dit jamais « je t'aime ». Il dit « t'es où ? ».",
    verdict: "Vous vous aimez. Vous ne savez juste pas le dire au même moment.",
    pdf: "PDF",
    share: "Partager",
    chips: ["💔 Mon ex", "🌀 Situationship", "💌 Mon couple", "🐐 Groupe des potes", "🏠 Groupe famille", "👀 Mon crush", "🤝 Meilleure amie"],
    endLine: ["Rayan a lu votre conv.", "Il sait."],
    cta: "Aperçu gratuit →",
  },
  en: {
    hook: [
      { me: false, text: "where are you?" },
      { me: true, text: "\"just because\", at 1am?" },
      { me: false, text: "ok fine I miss you" },
      { me: true, text: "don't \"ok\" me" },
    ],
    other: "Jake",
    headline: ["What if someone", "actually", "READ", "your chat?"],
    name: "Rayan",
    tagline: ["He read", "everything.", "He knows."],
    fileKind: "WhatsApp export",
    messagesRead: "messages read",
    stats: [
      { label: "Who texts first", value: 72, suffix: "%", sub: "You. Always you." },
      { label: "Record day", value: 1304, suffix: "", sub: "messages on Nov 25" },
      { label: "Longest silence", value: 143, suffix: " days", sub: "then a \"hey stranger\"" },
      { label: "Peak at", value: 1, suffix: "am", sub: "the real talks" },
    ],
    kicker: "RAYAN · REPORT",
    title: "\"Just because\", at 1am",
    chapter: "CHAPTER",
    chapters: ["Who texts first", "The week it all changed", "The verdict"],
    para: "You text first 72% of the time. He answers… once his game is over.",
    quote: "ok fine I miss you",
    highlight: "He never says \"I love you\". He says \"where are you?\".",
    verdict: "You love each other. You just never say it at the same time.",
    pdf: "PDF",
    share: "Share",
    chips: ["💔 My ex", "🌀 Situationship", "💌 My partner", "🐐 The group chat", "🏠 Family group", "👀 My crush", "🤝 My best friend"],
    endLine: ["Rayan read your chat.", "He knows."],
    cta: "Free preview →",
  },
} satisfies Record<Lang, unknown>;

export type Copy = (typeof COPY)["fr"];
