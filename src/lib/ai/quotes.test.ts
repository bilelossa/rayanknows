import { describe, expect, it } from "vitest";
import type { ParsedChat } from "../chat/types";
import { fixQuotes } from "./quotes";

const chat: ParsedChat = {
  participants: { Yanis: "Yanis", Inès: "Inès" },
  dateOrder: "DMY",
  skippedLines: 0,
  messages: [
    { ts: 1, sender: "Yanis", text: "bon ok tu me manques", media: false, deleted: false },
    { ts: 2, sender: "Inès", text: "ne me fais pas le « ok » stp", media: false, deleted: false },
    { ts: 3, sender: "Yanis", text: "promis j'appelle demain matin", media: false, deleted: false },
  ],
};

describe("quote fidelity", () => {
  it("keeps real quotes, swaps reworded ones for the exact message, drops invented ones", () => {
    const report = [
      "# « Comme ça », à 1h",
      "> **Yanis** : bon ok tu me manques",
      "> **Yanis** : promis je t'appelle demain matin",
      "> **Inès** : je ne t'ai jamais aimé franchement",
      "Il dit « je t'aime plus que tout au monde » alors qu'il écrit « bon ok tu me manques ».",
    ].join("\n");
    const { text, replaced, dropped, unquoted } = fixQuotes(report, chat);
    expect(text.split("\n")).toEqual([
      "# « Comme ça », à 1h",
      "> **Yanis** : bon ok tu me manques",
      "> **Yanis** : promis j'appelle demain matin",
      "Il dit je t'aime plus que tout au monde alors qu'il écrit « bon ok tu me manques ».",
    ]);
    expect({ replaced, dropped, unquoted }).toEqual({ replaced: 1, dropped: 1, unquoted: 1 });
  });

  it("checks each part of a burst bubble", () => {
    const { text } = fixQuotes("> **Yanis** : bon ok tu me manques ‖ et j'ai mangé une pizza géante", chat);
    expect(text).toBe("> **Yanis** : bon ok tu me manques");
  });

  it("accepts a quote that joins consecutive messages", () => {
    const line = "Il écrit « bon ok tu me manques / ne me fais pas le ok stp » le même soir.";
    expect(fixQuotes(line, chat).text).toBe(line);
  });
});
