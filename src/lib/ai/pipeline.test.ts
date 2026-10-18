import { beforeEach, describe, expect, it, vi } from "vitest";
import { computeStats } from "../chat/stats";
import type { ParsedChat } from "../chat/types";

// The report request is captured, never sent
const { stream } = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { stream } }; } }));
import { endsOnCut, inventedNumbers, streamReport } from "./pipeline";
import { previewSystemPrompt } from "./prompts";

const chat: ParsedChat = {
  participants: { Yanis: "Yanis", Inès: "Inès" },
  dateOrder: "DMY",
  skippedLines: 0,
  messages: [
    { ts: Date.UTC(2026, 2, 14, 21), sender: "Yanis", text: "on fait une pause ?", media: false, deleted: false },
    { ts: Date.UTC(2026, 2, 14, 22), sender: "Inès", text: "si c'est ce que tu veux", media: false, deleted: false },
  ],
};
const input = { chat, stats: computeStats(chat), kind: "couple" as const, lang: "fr" as const, uploaderAlias: "Inès", userNote: null };

const CUT = "# Qui a lâché en premier ?\n\nTout a l'air calme.\n\nLe 14 mars, Yanis t'écrit « on fait une pause ? ». Et ce que tu lui réponds, c'est…";
const OLD = "# Le calme avant\n\nUn constat.\n\n## Ce que le rapport complet te révèle\n\n- Pourquoi il demande une pause…\n- Ce que tu ne lui dis pas\n- Ce que tu devrais faire…";

describe("preview cut", () => {
  it("recognises a preview that stops mid-sentence, not the old teaser lists", () => {
    expect(endsOnCut(CUT)).toBe(true);
    expect(endsOnCut(CUT.replace("…", "..."))).toBe(true);
    expect(endsOnCut("Intro.\n\n**Et ce soir-là, tu lui écris…**")).toBe(true);
    expect(endsOnCut(OLD)).toBe(false);
    expect(endsOnCut("# Titre\n\nUn constat. Une phrase finie.")).toBe(false);
    expect(endsOnCut("Intro.\n\n> **Yanis** : bon…")).toBe(false);
  });

  it("the day of a written date is not an invented count", () => {
    expect(inventedNumbers("Il l'a écrit 16 fois.", input.stats)).toEqual(["16"]);
    for (const date of ["le 16 novembre 2024", "le 16 Novembre", "March 16", "the 16th of March", "16 de mayo", "16. März", "16 Kasım'da", "16 settembre"])
      expect(inventedNumbers(`Et ${date}, il écrit 88 fois « ok ».`, input.stats)).toEqual(["88"]);
  });

  it("hook previews end on the cut, the others still tease three things", () => {
    expect(previewSystemPrompt("fr", { hook: true })).toContain("End on a real cut");
    expect(previewSystemPrompt("fr", { hook: true })).not.toContain("tease three");
    expect(previewSystemPrompt("fr")).toContain("tease three");
  });
});

describe("report after the preview", () => {
  beforeEach(() => stream.mockClear());
  type Request = { system: { text: string; cache_control?: object }[]; messages: { content: string }[] };
  const request = async (preview?: string | null) => {
    stream.mockClear();
    await streamReport(input, { preview });
    return stream.mock.calls[0][0] as Request;
  };

  it("hands a cut preview to the writer in the user turn, never in the cached system prompt", async () => {
    const withCut = await request(CUT);
    const without = await request(null);
    expect(withCut.messages[0].content).toContain("<free_preview");
    expect(withCut.messages[0].content).toContain("Et ce que tu lui réponds, c'est…");
    expect(withCut.system).toEqual(without.system);
    expect(withCut.system[0].cache_control).toEqual({ type: "ephemeral" });
  });

  it("writes as before without a preview, or after an old one", async () => {
    for (const preview of [undefined, null, OLD]) expect((await request(preview)).messages[0].content).not.toContain("free_preview");
  });

  it("follow-ups never get it", async () => {
    stream.mockClear();
    await streamReport(input, { preview: CUT, followUp: { request: "Et Yanis ?", previousReports: ["# Rapport"] } });
    expect((stream.mock.calls[0][0] as Request).messages[0].content).not.toContain("free_preview");
  });
});
