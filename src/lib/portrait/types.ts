import type { ChatStats } from "../chat/stats";
import type { ReportLang } from "../chat/types";
import type { Payment } from "../store";

/** Who the other side of a conversation is to the uploader */
export const RELATIONS = ["mother", "father", "partner", "ex", "crush", "friend", "friends", "family", "sibling", "work", "other"] as const;
export type Relation = (typeof RELATIONS)[number];

export const MIN_CHATS = 2;
export const MAX_CHATS = 5;

/** One conversation of a portrait, as stored on the record (the messages themselves are in storage) */
export type PortraitChat = {
  n: number;
  relation: Relation;
  /** How the uploader calls the other side: "Maman", "Léa", "Les potes" */
  label: string;
  source: "whatsapp" | "instagram";
  /** The uploader's alias in this conversation (renamed to meName before storing) */
  me: string;
  participants: Record<string, string>;
  stats: ChatStats;
  /** Reused from a report this visitor bought: the messages are read from that chat */
  fromChatId?: string;
};

export type PortraitStatus = "none" | "writing" | "done" | "error";

export type PortraitRecord = {
  id: string;
  createdAt: string;
  ownerSession: string;
  email: string | null;
  lang: ReportLang;
  userNote: string | null;
  chats: PortraitChat[];
  meName: string;
  preview: string | null;
  report: string | null;
  reportStatus: PortraitStatus;
  paid: boolean;
  payment: Payment | null;
  stripeSessionId: string | null;
  notes: string[][] | null;
  usage: import("../ai/pipeline").Usage[];
  accessKey: string;
  emailSentAt: string | null;
  country: string | null;
};
