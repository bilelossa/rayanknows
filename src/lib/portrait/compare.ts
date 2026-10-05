import type { ChatStats, ParticipantStats } from "../chat/stats";
import type { PortraitChat } from "./types";

// What the uploader does in each conversation, side by side: the free part of the portrait
// (computed exactly, no AI) and the numbers the writer is allowed to cite.

export type Facet = {
  n: number;
  label: string;
  relation: PortraitChat["relation"];
  source: PortraitChat["source"];
  totalMessages: number;
  firstDate: string;
  lastDate: string;
  /** Share of the messages written by the uploader (0-1) */
  myShare: number;
  /** Share of the conversations (after 6 h of silence) the uploader started (0-1), null if too few */
  iStart: number | null;
  /** Median time the uploader takes to answer a reach-out after 30 min of silence, in seconds */
  myReply: number | null;
  /** Same for the other side (the busiest other person in a group) */
  theirReply: number | null;
  /** Share of the uploader's messages sent between 22:00 and 03:00 (0-1) */
  myLateNight: number;
  myAvgWords: number;
  myLaughs: number;
  myLoveWords: number;
  myApologies: number;
  myQuestions: number;
  myTopWords: string[];
  myTopEmojis: string[];
};

const LATE = [22, 23, 0, 1, 2];

const plain = (w: string) => w.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Names of the people in the chat (and how the uploader calls them) aren't "their words" */
function namesOf(chat: Pick<PortraitChat, "label">, stats: ChatStats) {
  const names = new Set<string>();
  for (const n of [chat.label, ...stats.participants.map((p) => p.alias)]) for (const w of n.split(/[^\p{L}]+/u)) if (w) names.add(plain(w));
  return names;
}

/** Every name in a portrait (participants and labels of all its conversations), kept out of "their words" */
export function portraitNames(chats: Pick<PortraitChat, "label" | "participants">[]) {
  const names = new Set<string>();
  for (const c of chats) for (const n of [c.label, ...Object.keys(c.participants), ...Object.values(c.participants)]) for (const w of n.split(/[^\p{L}]+/u)) if (w) names.add(plain(w));
  return names;
}

export function facetOf(chat: Pick<PortraitChat, "n" | "label" | "relation" | "source" | "me">, stats: ChatStats, exclude: Set<string> = new Set()): Facet | null {
  const me = stats.participants.find((p) => p.alias === chat.me);
  if (!me) return null;
  const others = stats.participants.filter((p) => p.alias !== chat.me);
  const other: ParticipantStats | undefined = others[0];
  const starts = stats.participants.reduce((a, p) => a + p.conversationsStarted, 0);
  const round = (x: number, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
  return {
    n: chat.n,
    label: chat.label,
    relation: chat.relation,
    source: chat.source,
    totalMessages: stats.totalMessages,
    firstDate: stats.firstDate,
    lastDate: stats.lastDate,
    myShare: me.share,
    iStart: starts >= 5 ? round(me.conversationsStarted / starts) : null,
    myReply: me.medianRelaunchReplySeconds,
    theirReply: other?.medianRelaunchReplySeconds ?? null,
    myLateNight: me.messages ? round(LATE.reduce((a, h) => a + me.hours[h], 0) / me.messages) : 0,
    myAvgWords: me.avgWords,
    myLaughs: me.laughs,
    myLoveWords: me.loveWords,
    myApologies: me.apologies,
    myQuestions: me.questions,
    myTopWords: me.topWords
      .map(([w]) => w)
      .filter((w) => !namesOf(chat, stats).has(plain(w)) && !exclude.has(plain(w)))
      .slice(0, 5),
    myTopEmojis: me.topEmojis.slice(0, 3).map(([e]) => e),
  };
}

/** Words the uploader uses in at least two conversations: their "signature" across relationships */
export function sharedWords(facets: Facet[]) {
  const count = new Map<string, number>();
  for (const f of facets) for (const w of new Set(f.myTopWords)) count.set(w, (count.get(w) ?? 0) + 1);
  return [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([w]) => w);
}
