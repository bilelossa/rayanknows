// Instagram launch ad: every word on screen. The DMs, names and numbers are demo content.

export const IG_COPY = {
  fr: {
    handle: "jules.mp4",
    active: "Actif il y a 2 min",
    dms: [
      { me: false, text: "t'as vu ma story ?" },
      { me: true, text: "laquelle 👀" },
      { me: false, text: "celle de 2h du mat" },
      { me: true, text: "…tu sais très bien laquelle" },
    ],
    seen: "Vu",
    headline: ["Et tes DM", "Instagram,", "on en parle ?"],
    badge: "NOUVEAU",
    reveal: ["Rayan lit", "maintenant", "tes DM Insta."],
    steps: [
      { title: "Exporte tes messages", sub: "Depuis Instagram, en 2 minutes" },
      { title: "Dépose le fichier", sub: "Il reste sur ton téléphone" },
      { title: "Choisis la conv", sub: "Rayan lit tout le reste" },
    ],
    toggles: ["Messages", "Format JSON"],
    zip: "instagram.zip",
    threads: [
      { name: "Jules", meta: "4 812 messages · 2024 – 2026" },
      { name: "Didi ?", meta: "24 870 messages · compte supprimé" },
      { name: "Les potes 🔥", meta: "1 203 messages" },
    ],
    kicker: "RAYAN · RAPPORT",
    title: "« Vu », à 2h du matin",
    chapter: "CHAPITRE",
    chapters: ["Celui qui répond en story", "Le soir où tout a changé"],
    stats: [
      { value: 1094, label: "vocaux" },
      { value: 87, suffix: " %", label: "de réponses en story" },
      { value: 412, label: "reels envoyés" },
    ],
    quote: "celle de 2h du mat",
    highlight: "Il ne t'écrit jamais en premier. Il répond à tes stories.",
    endLine: ["WhatsApp ou Instagram.", "Rayan sait."],
    cta: "Aperçu gratuit →",
    newLine: "Nouveau : tes DM Instagram",
  },
  en: {
    handle: "jules.mp4",
    active: "Active 2m ago",
    dms: [
      { me: false, text: "did you see my story?" },
      { me: true, text: "which one 👀" },
      { me: false, text: "the 2am one" },
      { me: true, text: "…you know exactly which one" },
    ],
    seen: "Seen",
    headline: ["And your", "Instagram DMs,", "shall we talk?"],
    badge: "NEW",
    reveal: ["Rayan now", "reads your", "Insta DMs."],
    steps: [
      { title: "Export your messages", sub: "From Instagram, in 2 minutes" },
      { title: "Drop the file", sub: "It stays on your phone" },
      { title: "Pick the chat", sub: "Rayan reads the rest" },
    ],
    toggles: ["Messages", "JSON format"],
    zip: "instagram.zip",
    threads: [
      { name: "Jules", meta: "4,812 messages · 2024 – 2026" },
      { name: "Didi?", meta: "24,870 messages · deleted account" },
      { name: "The group 🔥", meta: "1,203 messages" },
    ],
    kicker: "RAYAN · REPORT",
    title: "\"Seen\", at 2am",
    chapter: "CHAPTER",
    chapters: ["The one who replies to stories", "The night it all changed"],
    stats: [
      { value: 1094, label: "voice notes" },
      { value: 87, suffix: "%", label: "replies via stories" },
      { value: 412, label: "reels sent" },
    ],
    quote: "the 2am one",
    highlight: "He never texts first. He replies to your stories.",
    endLine: ["WhatsApp or Instagram.", "Rayan knows."],
    cta: "Free preview →",
    newLine: "New: your Instagram DMs",
  },
};

export type IgCopy = (typeof IG_COPY)["fr"];

/** Instagram's brand gradient */
export const IG_GRADIENT = "radial-gradient(130% 120% at 15% 105%, #feda75 0%, #fa7e1e 22%, #d62976 48%, #962fbf 72%, #4f5bd5 100%)";
export const IG_LINEAR = "linear-gradient(135deg, #feda75, #fa7e1e 25%, #d62976 50%, #962fbf 75%, #4f5bd5)";
/** My DM bubbles in Instagram: purple to blue */
export const IG_ME = "linear-gradient(135deg, #a033ff 0%, #6a4bff 55%, #3f6bff 100%)";
