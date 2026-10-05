import { describe, expect, it } from "vitest";
import { guessMe } from "./me";

describe("guessMe", () => {
  it("finds the one person present in every chat, across spellings", () => {
    const g = guessMe([
      { "Bilel 🦁": "Bilel 🦁", Maman: "Maman" },
      { "bilel sayy": "bilel sayy", "Léa": "Léa" },
      { Bilel: "Bilel", Yanis: "Yanis", Sarah: "Sarah" },
    ]);
    expect(g.aliases).toEqual(["Bilel 🦁", "bilel sayy", "Bilel"]);
    expect(g.name).toBe("Bilel");
  });
  it("prefers the Instagram account holder", () => {
    const g = guessMe([{ Sam: "Sam", Lina: "Lina" }, { Lina: "Lina", Sam: "Sam" }], [null, "Sam"]);
    expect(g.aliases).toEqual(["Sam", "Sam"]);
  });
  it("leaves a chat empty when nobody matches, gives up when no one is shared", () => {
    expect(guessMe([{ A: "Anna", B: "Bob" }, { C: "Carl", D: "Dina" }]).name).toBeNull();
    const g = guessMe([{ Sam: "Sam", Mo: "Mo" }, { Sam: "Sam", Lu: "Lu" }, { Xavier: "Xavier", Yo: "Yo" }]);
    expect(g.aliases).toEqual(["Sam", "Sam", null]);
  });
});
