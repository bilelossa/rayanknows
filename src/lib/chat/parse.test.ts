import { describe, expect, it } from "vitest";
import { parseWhatsAppExport } from "./parse";
import { computeStats } from "./stats";
import { chunkDays, sampleDays, toDayBlocks } from "./compact";

const LRM = "‎";

describe("parseWhatsAppExport", () => {
  it("parses Android FR exports with multi-line messages and media", () => {
    const chat = parseWhatsAppExport(
      [
        "12/03/2023 21:45 - Les messages et les appels sont chiffrés de bout en bout.",
        "12/03/2023 21:45 - Marie Dupont: t'es où ?",
        "12/03/2023 21:47 - Karim: j'arrive",
        "dans 5 min",
        "13/03/2023 08:02 - Karim: <Médias omis>",
        "13/03/2023 08:03 - Marie Dupont: Ce message a été supprimé",
      ].join("\n"),
    );
    expect(chat.dateOrder).toBe("DMY");
    expect(chat.messages).toHaveLength(4);
    expect(chat.messages[1]).toMatchObject({ sender: "Karim", text: "j'arrive\ndans 5 min" });
    expect(chat.messages[2].media).toBe(true);
    expect(chat.messages[3].deleted).toBe(true);
    expect(chat.participants).toEqual({ Marie: "Marie Dupont", Karim: "Karim" });
    expect(new Date(chat.messages[0].ts).toISOString()).toBe("2023-03-12T21:45:00.000Z");
  });

  it("parses iOS exports, drops system lines attributed to the group", () => {
    const chat = parseWhatsAppExport(
      [
        `[12/03/2023, 21:45:12] Les Potes: ${LRM}Les messages et les appels sont chiffrés de bout en bout.`,
        `[12/03/2023, 21:45:30] Les Potes: ${LRM}Hugo a ajouté Léa`,
        "[12/03/2023, 21:46:01] Hugo: salut la team",
        `[12/03/2023, 21:47:10] Léa: ${LRM}image absente`,
        "[13/03/2023, 09:00:00] Léa: hello <Ce message a été modifié>",
        `[13/03/2023, 09:05:00] Hugo: lasagne de fou ${LRM}image omitted`,
      ].join("\n"),
    );
    expect(chat.messages.map((m) => m.sender)).toEqual(["Hugo", "Léa", "Léa", "Hugo"]);
    expect(chat.messages[3]).toMatchObject({ text: "lasagne de fou", media: true });
    expect(chat.messages[1].media).toBe(true);
    expect(chat.messages[2].text).toBe("hello");
    expect(Object.keys(chat.participants)).not.toContain("Les");
  });

  it("parses US exports with AM/PM and month-first dates", () => {
    const chat = parseWhatsAppExport(
      [
        "3/12/23, 9:45 PM - Jake: you up?",
        "3/12/23, 12:05 AM - Emma: lol no",
        "3/13/23, 12:30 PM - Emma: call me +1 (415) 555-0199",
      ].join("\n"),
    );
    expect(chat.dateOrder).toBe("MDY");
    expect(new Date(chat.messages[0].ts).toISOString()).toBe("2023-03-12T00:05:00.000Z");
    expect(new Date(chat.messages[1].ts).toISOString()).toBe("2023-03-12T21:45:00.000Z");
    expect(chat.messages[2].text).toBe("call me [numéro]");
  });

  it("aliases unsaved phone numbers and keeps same first names distinct", () => {
    const chat = parseWhatsAppExport(
      [
        "01.02.24, 10:00 - +49 151 2345678: hallo",
        "01.02.24, 10:01 - Anna Schmidt: hi",
        "01.02.24, 10:02 - Anna Weber: hey",
        "01.02.24, 10:03 - Anna Schmidt: 😂😂",
      ].join("\n"),
    );
    expect(chat.participants).toEqual({ "Anna Schmidt": "Anna Schmidt", P1: "P1", "Anna Weber": "Anna Weber" });
  });
});

describe("stats and compaction", () => {
  const lines: string[] = [];
  for (let day = 1; day <= 28; day++) {
    for (let i = 0; i < 10; i++) {
      const who = i % 2 ? "Marie" : "Karim";
      lines.push(`${String(day).padStart(2, "0")}/02/2024 ${10 + i}:00 - ${who}: message ${i} mdr 😂 je t'aime ?`);
    }
  }
  const chat = parseWhatsAppExport(lines.join("\n"));

  it("computes per-person stats", () => {
    const s = computeStats(chat);
    expect(s.totalMessages).toBe(280);
    expect(s.activeDays).toBe(28);
    expect(s.longestStreakDays).toBe(28);
    const karim = s.participants.find((p) => p.alias === "Karim")!;
    expect(karim.messages).toBe(140);
    expect(karim.conversationsStarted).toBe(28);
    expect(karim.medianReplyMinutes).toBe(60);
    expect(karim.topEmojis[0]).toEqual(["😂", 140]);
    expect(karim.loveWords).toBe(140);
  });

  it("samples within budget and chunks by size", () => {
    const blocks = toDayBlocks(chat.messages);
    expect(blocks).toHaveLength(28);
    const sample = sampleDays(blocks, 1500);
    expect(sample.reduce((s, b) => s + b.tokens, 0)).toBeLessThanOrEqual(1500);
    expect(sample[0].date).toBe("2024-02-01");
    const chunks = chunkDays(blocks, 1000);
    expect(chunks.flat()).toHaveLength(28);
  });
});

describe("aliases", () => {
  it("strips the iOS ~ prefix and keeps same-first-name relatives distinct", () => {
    const chat = parseWhatsAppExport(
      [
        "[01/02/2024, 10:00:00] ~ Marsou: salam",
        "[01/02/2024, 10:01:00] Tata Samira: coucou",
        "[01/02/2024, 10:02:00] Tata Fatima: 😘",
        "[01/02/2024, 10:03:00] Tata: hello",
      ].join("\n"),
    );
    expect(Object.keys(chat.participants).sort()).toEqual(["Marsou", "Tata", "Tata Fatima", "Tata Samira"].sort());
  });
});

describe("inventedNumbers", async () => {
  const { inventedNumbers } = await import("../ai/pipeline");
  const lines: string[] = [];
  for (let d = 1; d <= 20; d++) for (let i = 0; i < 6; i++) lines.push(`${String(d).padStart(2, "0")}/03/2024 1${i}:00 - ${i % 2 ? "Inès" : "Yanis"}: salut`);
  const stats = computeStats(parseWhatsAppExport(lines.join("\n")));
  it("flags counts that are not in the stats, keeps real ones", () => {
    expect(inventedNumbers("Vous avez échangé 120 messages, dont 60 pour Inès.", stats)).toEqual([]);
    expect(inventedNumbers("Tu as dit « t'es où » 88 fois depuis 2024, à 21:45.", stats)).toEqual(["88"]);
    expect(inventedNumbers("Inès écrit 50 % des messages, pendant 20 jours.", stats)).toEqual([]);
  });
});

describe("renameParticipants", async () => {
  const { renameParticipants, cleanName, suggestedName } = await import("./rename");
  it("renames senders everywhere, strips emojis, keeps names unique", () => {
    const chat = parseWhatsAppExport(
      ["01/02/2024 10:00 - Ma bestie 💅: coucou", "01/02/2024 10:01 - Karim: salut", "01/02/2024 10:02 - Ma bestie 💅: ça va ?"].join("\n"),
    );
    const before = Object.keys(chat.participants);
    const { chat: renamed } = renameParticipants(chat, { [before[0]]: "Léa 💅", Karim: "Léa" });
    expect(cleanName("Chéri ❤️")).toBe("Chéri");
    expect(suggestedName("Yanis", "Yanis Benali")).toBe("Yanis");
    expect(suggestedName("Ma", "Ma chérie 💖")).toBe("Ma chérie");
    expect(suggestedName("Tata Aicha", "Tata Aicha")).toBe("Tata Aicha");
    expect(Object.keys(renamed.participants)).toEqual(["Léa", "Léa 2"]);
    expect(renamed.messages.map((m) => m.sender)).toEqual(["Léa", "Léa 2", "Léa"]);
    // Keeping the same short name still replaces the long display name
    const full = parseWhatsAppExport(["01/02/2024 10:00 - Yanis Benali: yo", "01/02/2024 10:01 - Inès: hey"].join("\n"));
    expect(renameParticipants(full, { Yanis: "Yanis" }).chat.participants.Yanis).toBe("Yanis");
  });
});

describe("bursts", async () => {
  const { toDayBlocks } = await import("./compact");
  const { segment } = await import("../report-format");
  it("merges a burst into one line and splits it back into bubbles", () => {
    const t = Date.parse("2024-03-12T21:45:00Z");
    const m = (s: number, sender: string, text: string, media = false) => ({ ts: t + s * 1000, sender, text, media, deleted: false });
    const day = toDayBlocks([m(0, "A", "t'es où"), m(30, "A", "réponds"), m(40, "A", "", true), m(50, "A", "", true), m(60, "B", "là"), m(900, "B", "ok")] as never)[0];
    expect(day.text).toBe("## 2024-03-12 (mar.)\n21:45 A: t'es où ‖ réponds ‖ [média ×2]\n21:46 B: là\n22:00 B: ok");
    expect(day.messages).toBe(6);
    const seg = segment("> **A** : t'es où ‖ réponds\nIl écrit « a ‖ b ».");
    expect(seg).toEqual([
      { kind: "bubbles", items: [{ sender: "A", text: "t'es où" }, { sender: "A", text: "réponds" }] },
      { kind: "md", text: "Il écrit « a / b »." },
    ]);
  });
});
