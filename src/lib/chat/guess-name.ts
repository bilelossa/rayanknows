import { STOPWORDS } from "./stats";

// Instagram hides the name of deleted, deactivated or blocking accounts ("Instagram User").
// People call each other by their first name, so we look at how the account holder addresses
// the other person ("salut Sarah", "merci Sarah", "Sarah t'es où") and keep a name only when one
// clearly stands out. Runs in the browser; it's shown as a guess ("Sarah ?"), never as a fact.

const WORD = "(\\p{Lu}?[\\p{L}][\\p{L}'’-]{1,14})";
const GREETING =
  "salut|slt|cc|coucou|hey|hello|hi|yo|wesh|wsh|bonjour|bjr|bonsoir|bsr|merci|mrc|bravo|ciao|hola|oi|hallo|bisous|bisou|bonne nuit|joyeux anniversaire|bon anniversaire|happy birthday|gracias|grazie|obrigad[oa]|danke|tkt|t'inquiète|désolé|désolée|pardon|sorry";
const PATTERNS = [
  new RegExp(`^(?:${GREETING})[\\s,!]+${WORD}`, "iu"), // "salut Sarah", "merci Sarah"
  new RegExp(`^${WORD}\\s*[,!?]`, "u"), // "Sarah, t'es où"
  new RegExp(`[\\s,]${WORD}\\s*[!?.❤️😘🥰]*$`, "u"), // "ok à demain Sarah !"
];

/** Words that look like a name in those spots but aren't one */
const NOT_NAMES = new Set(
  (
    "mdr ptdr lol jpp mec meuf gros grosse frero frérot frère frere soeur sœur bro sis poto pote reuf reuss khey wesh wsh " +
    "bb bébé bebe chérie cherie chéri cheri amour coeur cœur ma mon ma belle beau belle princesse ptite petite chou loulou " +
    "babe baby honey dude man girl guys gars les vous toi moi lui elle eux tous tout toutes demain ce soir aujourd'hui hier " +
    "mdrr ptdrr ahah haha oui ouais non nan ok okay daccord d'accord merci stp svp please bien bon top grave trop " +
    "maman papa mama mère pere père tata tonton mamie papi frangin frangine cousin cousine madame monsieur bg chef boss " +
    "chat ça ca cela quoi pourquoi comment quand vrai faux jure wallah wallaye inshallah hamdoulah allah dieu tkt mtn jsp jsuis cherie chérie coeur bébé"
  ).split(/\s+/),
);

export function guessName(lines: string[], exclude: string[] = []): string | null {
  const banned = new Set([...exclude.flatMap((n) => n.toLowerCase().split(/\s+/))]);
  const texts = lines.map((l) => l.trim()).filter((l) => l && l.length <= 160);

  // How often each word is used to address someone, and how it was spelled
  const hits = new Map<string, { n: number; shown: string }>();
  for (const text of texts) {
    for (const re of PATTERNS) {
      const m = re.exec(text);
      if (!m) continue;
      const word = m[1].replace(/[’']$/, "");
      const key = word.toLowerCase();
      if (key.length < 3 || STOPWORDS.has(key) || NOT_NAMES.has(key) || banned.has(key) || /\d/.test(key)) continue;
      const h = hits.get(key) ?? { n: 0, shown: word };
      h.n++;
      if (/^\p{Lu}/u.test(word)) h.shown = word;
      hits.set(key, h);
      break;
    }
  }
  if (!hits.size) return null;

  // A name is mostly used to address the person; an ordinary word ("chat", "bien") is used everywhere
  const all = texts.join("\n").toLowerCase();
  const total = (key: string) => (all.match(new RegExp(`(?<![\\p{L}])${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "gu")) ?? []).length;
  const candidates = [...hits]
    .map(([key, h]) => ({ key, n: h.n, shown: h.shown, ratio: h.n / Math.max(1, total(key)) }))
    .filter((c) => c.ratio >= 0.25);

  // Spellings of the same name ("didi" / "didim") count together, under the most used one
  const merged: typeof candidates = [];
  for (const c of candidates.sort((a, b) => b.n - a.n)) {
    const same = merged.find((m) => (m.key.startsWith(c.key) || c.key.startsWith(m.key)) && Math.abs(m.key.length - c.key.length) <= 2);
    if (same) same.n += c.n;
    else merged.push({ ...c });
  }
  merged.sort((a, b) => b.n - a.n);
  const [best, next] = merged;
  const floor = texts.length > 300 ? 5 : 3;
  if (!best || best.n < floor || (next && best.n < next.n * 1.8)) return null;
  return best.shown.charAt(0).toUpperCase() + best.shown.slice(1).toLowerCase();
}
