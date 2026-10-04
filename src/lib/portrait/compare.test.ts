import { describe, expect, it } from "vitest";
import { computeStats } from "../chat/stats";
import { facetOf, sharedWords } from "./compare";

const MIN = 60_000;
const t = Date.UTC(2024, 0, 1, 10);
const msg = (sender: string, at: number, text = "salut ok") => ({ ts: t + at, sender, text, media: false, deleted: false });

describe("facetOf", () => {
  it("describes the uploader's side of one conversation", () => {
    const stats = computeStats({
      participants: { Moi: "Moi", Maman: "Maman" },
      dateOrder: "DMY",
      skippedLines: 0,
      messages: [msg("Maman", 0), msg("Moi", 10 * MIN), msg("Maman", 11 * MIN), msg("Moi", 300 * MIN, "tu fais quoi"), msg("Maman", 320 * MIN), msg("Maman", 600 * MIN), msg("Moi", 610 * MIN)],
    });
    const f = facetOf({ n: 1, label: "Maman", relation: "mother", source: "whatsapp", me: "Moi" }, stats)!;
    expect(f.myShare).toBeCloseTo(3 / 7, 2);
    expect(f.myReply).toBe(600);
    expect(f.theirReply).toBe(1200);
    expect(f.totalMessages).toBe(7);
  });
  it("finds the words used with several people", () => {
    const base = { n: 1, label: "", relation: "friend" as const, source: "whatsapp" as const, totalMessages: 1, firstDate: "", lastDate: "", myShare: 0, iStart: null, myReply: null, theirReply: null, myLateNight: 0, myAvgWords: 0, myLaughs: 0, myLoveWords: 0, myApologies: 0, myQuestions: 0, myTopEmojis: [] };
    expect(sharedWords([{ ...base, myTopWords: ["frère", "wesh"] }, { ...base, myTopWords: ["wesh", "bisous"] }])).toEqual(["wesh"]);
  });
});
