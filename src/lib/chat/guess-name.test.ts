import { describe, expect, it } from "vitest";
import { guessName } from "./guess-name";

describe("guessing the first name of a hidden account", () => {
  it("finds the name the account holder keeps using", () => {
    const lines = ["salut Sarah", "t'es où ?", "merci Sarah !", "Sarah, tu viens ce soir ?", "ok bébé", "à demain sarah", "mdr", "bonne nuit Sarah"];
    expect(guessName(lines, ["Bilel"])).toBe("Sarah");
  });

  it("ignores nicknames, words and the holder's own name", () => {
    expect(guessName(["salut bébé", "merci mon coeur", "ok frérot", "Bilel, t'es là ?", "salut Bilel", "merci Bilel"], ["Bilel"])).toBeNull();
  });

  it("stays silent when no name clearly stands out", () => {
    expect(guessName(["salut Sarah", "salut Inès", "merci Sarah", "merci Inès"])).toBeNull();
    expect(guessName(["salut Sarah"])).toBeNull();
  });

  it("works when everything is typed in lowercase, with a nickname and its short form", () => {
    const lines = [
      ...Array(6).fill("didim, t'es où"),
      ...Array(5).fill("bonne nuit didi"),
      ...Array(3).fill("salut mon coeur"),
      "le chat dort", "j'aime bien le chat", "chat", "ok", "tkt didim",
    ];
    expect(guessName(lines, ["bilel"])).toBe("Didim");
  });
});
