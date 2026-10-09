// Shared by the server (lib/joker, api) and the page (c/[id]/joker.tsx).

/** "reply": they wrote, what do I answer? · "send": I wrote this, do I send it? */
export type JokerMode = "reply" | "send";

export type JokerInput = {
  /** Their message (reply) or the draft (send) */
  message: string;
  /** What the person wants out of it (optional, reply) */
  goal?: string;
  /** Messages exchanged since the export (optional) */
  recent?: string;
};

export type JokerOption = { tone: string; text: string; why: string };

export type JokerAnswer =
  | {
      mode: "reply";
      /** What they really mean, backed by the chat's history */
      meaning: string;
      options: JokerOption[];
      /** Index of the option Rayan recommends */
      best: number;
      timing: string;
      caution: string;
    }
  | {
      mode: "send";
      verdict: "send" | "tweak" | "dont";
      /** A few words: "ça va partir en reproche" */
      headline: string;
      /** How the other person will read it, backed by the chat's history */
      reading: string;
      /** The better version, in the person's own style ("" when it's fine as is) */
      rewrite: string;
      why: string;
      timing: string;
      caution: string;
    };

export const JOKER_LIMITS = { message: 2_000, goal: 300, recent: 4_000 } as const;
export const JOKERS_PER_PACK = 10;
