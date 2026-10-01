import type { Message, ParsedChat } from "./types";

// Everything numeric is computed here, never by the model: LLMs can't count.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** A message after this much silence opens a new conversation */
const NEW_CONVERSATION_GAP = 6 * HOUR;
/** Replies slower than this aren't counted as "replies" */
const MAX_REPLY_DELAY = 12 * HOUR;

const EMOJI = /\p{Extended_Pictographic}\ufe0f?(\u200d\p{Extended_Pictographic}\ufe0f?)*/gu;
const LAUGH =
  /\b(mdr+|ptdr+|xptdr|lol+|lmao+|haha[ha]*|hihi[hi]*|jaja[ja]*|jeje[je]*|kkkk+|rsrs+|hahah*|ahah[ah]*)\b|😂|🤣|💀/giu;
const LOVE =
  /\b(je t'?aime|jtm|i love you|ily|love you|te quiero|te amo|ti amo|ti voglio bene|ich liebe dich|bhebek|nhebek|كنبغيك|بحبك|احبك)\b|❤️|😍|🥰|😘/giu;
const SORRY = /\b(d[ée]sol[ée]e?s?|pardon|sorry|perd[oó]n|desculpa|scusa|excuse[- ]moi)\b/giu;

// Short multilingual stopword list, enough to surface each chat's own vocabulary
const STOPWORDS = new Set(
  (
    "le la les un une des de du et ou mais donc car je tu il elle on nous vous ils elles me te se moi toi lui " +
    "ce ça ca cette ces mon ma mes ton ta tes son sa ses en y a à au aux est es suis sont c'est pas ne plus " +
    "que qui quoi pour par sur dans avec sans oui non ok bon bah ben the a an and or but i you he she it we " +
    "they me my your is are was be to of in on at for with that this so not yes no just like el la los las " +
    "un una y o pero yo tú que de en es no si sí o eu você ele ela não sim um uma é io tu lui lei non sì che " +
    "il lo gli di da per con ma ya et j'ai t'es t'as j'suis jsuis cest ai as fait faire va vais trop très bien"
  ).split(/\s+/),
);

export type ParticipantStats = {
  alias: string;
  messages: number;
  share: number;
  words: number;
  avgWords: number;
  media: number;
  deleted: number;
  /** Times this person broke a silence of 6h+ */
  conversationsStarted: number;
  medianReplyMinutes: number | null;
  questions: number;
  laughs: number;
  loveWords: number;
  apologies: number;
  topEmojis: [string, number][];
  topWords: [string, number][];
  /** Messages per hour of day, 0-23 */
  hours: number[];
};

export type ChatStats = {
  totalMessages: number;
  participantsCount: number;
  firstDate: string;
  lastDate: string;
  daysSpan: number;
  activeDays: number;
  avgMessagesPerActiveDay: number;
  busiestDay: { date: string; messages: number } | null;
  longestStreakDays: number;
  longestSilence: { days: number; from: string; to: string } | null;
  /** YYYY-MM -> messages */
  monthly: Record<string, number>;
  /** YYYY-MM-DD -> messages (calendar heatmap; not sent to the model) */
  daily: Record<string, number>;
  /** Mon..Sun */
  weekdays: number[];
  hours: number[];
  topEmojis: [string, number][];
  topWords: [string, number][];
  participants: ParticipantStats[];
};

export function computeStats(chat: ParsedChat): ChatStats {
  const msgs = chat.messages;
  if (msgs.length === 0) throw new Error("Aucun message trouvé dans cet export.");

  const aliases = Object.keys(chat.participants);
  const per = new Map<string, ParticipantStats>();
  const replyDelays = new Map<string, number[]>();
  const emojiCounts = new Map<string, Map<string, number>>();
  const wordCounts = new Map<string, Map<string, number>>();
  for (const a of aliases) {
    per.set(a, {
      alias: a, messages: 0, share: 0, words: 0, avgWords: 0, media: 0, deleted: 0,
      conversationsStarted: 0, medianReplyMinutes: null, questions: 0, laughs: 0,
      loveWords: 0, apologies: 0, topEmojis: [], topWords: [], hours: Array(24).fill(0),
    });
    replyDelays.set(a, []);
    emojiCounts.set(a, new Map());
    wordCounts.set(a, new Map());
  }

  const daily = new Map<string, number>();
  const monthly: Record<string, number> = {};
  const weekdays = Array(7).fill(0);
  const hours = Array(24).fill(0);
  let longestSilence: ChatStats["longestSilence"] = null;
  let prev: Message | null = null;

  for (const m of msgs) {
    const p = per.get(m.sender)!;
    const d = new Date(m.ts);
    const day = isoDay(m.ts);
    const hour = d.getUTCHours();

    p.messages++;
    p.hours[hour]++;
    hours[hour]++;
    weekdays[(d.getUTCDay() + 6) % 7]++;
    daily.set(day, (daily.get(day) ?? 0) + 1);
    monthly[day.slice(0, 7)] = (monthly[day.slice(0, 7)] ?? 0) + 1;

    if (m.media) p.media++;
    if (m.deleted) p.deleted++;
    if (m.text) {
      const words = m.text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
      p.words += words.length;
      for (const w of words) {
        if (w.length < 3 || STOPWORDS.has(w)) continue;
        bump(wordCounts.get(m.sender)!, w);
      }
      // "❤" and "❤️" are the same emoji; keep the colour form so it renders in colour
      for (const e of m.text.match(EMOJI) ?? []) bump(emojiCounts.get(m.sender)!, e.length === 1 ? e + "\ufe0f" : e);
      if (m.text.includes("?")) p.questions++;
      p.laughs += (m.text.match(LAUGH) ?? []).length;
      p.loveWords += (m.text.match(LOVE) ?? []).length;
      p.apologies += (m.text.match(SORRY) ?? []).length;
    }

    if (!prev || m.ts - prev.ts >= NEW_CONVERSATION_GAP) p.conversationsStarted++;
    if (prev && prev.sender !== m.sender && m.ts - prev.ts <= MAX_REPLY_DELAY) {
      replyDelays.get(m.sender)!.push(m.ts - prev.ts);
    }
    if (prev) {
      const gap = m.ts - prev.ts;
      if (!longestSilence || gap / DAY > longestSilence.days) {
        longestSilence = { days: Math.round((gap / DAY) * 10) / 10, from: isoDay(prev.ts), to: day };
      }
    }
    prev = m;
  }

  const total = msgs.length;
  const merged = { emojis: new Map<string, number>(), words: new Map<string, number>() };
  for (const p of per.values()) {
    p.share = round(p.messages / total, 3);
    p.avgWords = p.messages ? round(p.words / p.messages, 1) : 0;
    p.medianReplyMinutes = median(replyDelays.get(p.alias)!.map((ms) => ms / 60_000));
    p.topEmojis = top(emojiCounts.get(p.alias)!, 5);
    p.topWords = top(wordCounts.get(p.alias)!, 10);
    for (const [k, v] of emojiCounts.get(p.alias)!) bump(merged.emojis, k, v);
    for (const [k, v] of wordCounts.get(p.alias)!) bump(merged.words, k, v);
  }

  const days = [...daily.keys()].sort();
  const busiest = [...daily.entries()].sort((a, b) => b[1] - a[1])[0];

  return {
    totalMessages: total,
    participantsCount: aliases.length,
    firstDate: isoDay(msgs[0].ts),
    lastDate: isoDay(msgs[total - 1].ts),
    daysSpan: Math.round((msgs[total - 1].ts - msgs[0].ts) / DAY) + 1,
    activeDays: days.length,
    avgMessagesPerActiveDay: round(total / days.length, 1),
    busiestDay: busiest ? { date: busiest[0], messages: busiest[1] } : null,
    longestStreakDays: longestStreak(days),
    longestSilence: longestSilence && longestSilence.days >= 1 ? longestSilence : null,
    monthly,
    daily: Object.fromEntries(daily),
    weekdays,
    hours,
    topEmojis: top(merged.emojis, 10),
    topWords: top(merged.words, 20),
    participants: [...per.values()].filter((p) => p.messages > 0).sort((a, b) => b.messages - a.messages),
  };
}

export function isoDay(ts: number) {
  return new Date(ts).toISOString().slice(0, 10);
}

function longestStreak(sortedDays: string[]) {
  let best = 0;
  let run = 0;
  let last = 0;
  for (const d of sortedDays) {
    const t = Date.parse(d);
    run = t - last === DAY ? run + 1 : 1;
    best = Math.max(best, run);
    last = t;
  }
  return best;
}

function bump(map: Map<string, number>, key: string, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

function top(map: Map<string, number>, n: number): [string, number][] {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

function median(values: number[]) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2, 1);
}

function round(n: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}
