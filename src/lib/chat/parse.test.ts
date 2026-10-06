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

  // iOS placeholders per locale: [line, media, deleted, text left]
  const IOS_MARKERS: [string, boolean, boolean, string][] = [
    [`${LRM}imagem ocultada`, true, false, ""],
    [`${LRM}áudio ocultado`, true, false, ""],
    [`${LRM}figurinha omitida`, true, false, ""],
    [`${LRM}Esta mensagem foi apagada.`, false, true, ""],
    [`olha o Pipoca ${LRM}imagem ocultada`, true, false, "olha o Pipoca"],
    [`${LRM}imagen omitida`, true, false, ""],
    [`${LRM}Se eliminó este mensaje.`, false, true, ""],
    [`${LRM}immagine omessa`, true, false, ""],
    [`${LRM}GIF omessa`, true, false, ""],
    [`${LRM}Bild weggelassen`, true, false, ""],
    [`${LRM}plan.pdf • ${LRM}2 Seiten ${LRM}Dokument weggelassen`, true, false, ""],
    [`${LRM}Du hast diese Nachricht gelöscht.`, false, true, ""],
    [`ok ${LRM}<Se editó este mensaje.>`, false, false, "ok"],
    [`ok ${LRM}<Mensagem editada>`, false, false, "ok"],
    [`ok ${LRM}<Questo messaggio è stato modificato>`, false, false, "ok"],
    [`ok ${LRM}<Diese Nachricht wurde bearbeitet.>`, false, false, "ok"],
  ];
  it.each(IOS_MARKERS)("detects the localized iOS marker %s", (line, media, deleted, text) => {
    const chat = parseWhatsAppExport(`[15/03/2025, 21:45:03] Bruna: oi\n[15/03/2025, 21:46:03] Bruna: ${line}`);
    expect(chat.messages).toHaveLength(2);
    expect(chat.messages[1]).toMatchObject({ media, deleted, text });
  });

  it("parses localized Android exports (pt-BR, es, it, de) and drops their system lines", () => {
    const chat = parseWhatsAppExport(
      [
        "15/03/2025 21:45 - As mensagens e ligações são protegidas com a criptografia de ponta a ponta. Toque para saber mais.",
        "15/03/2025 21:45 - Bruna criou o grupo \"Família 💛\"",
        "15/03/2025 21:46 - Bruna: <Mídia oculta>",
        "15/03/2025 21:47 - Mãe: Mensagem apagada",
        "16/03/2025 10:00 - +55 11 98765-4321 saiu",
        "16/03/2025 10:01 - Pai: BOM DIA <Mensagem editada>",
        "16/03/2025 10:02 - Pai: IMG-20250316-WA0001.jpg (arquivo anexado)",
        "16/03/2025 10:03 - Pai: null",
      ].join("\n"),
    );
    expect(chat.messages.map((m) => [m.sender, m.media, m.deleted, m.text])).toEqual([
      ["Bruna", true, false, ""],
      ["Mãe", false, true, ""],
      ["Pai", false, false, "BOM DIA"],
      ["Pai", true, false, ""],
      ["Pai", true, false, ""],
    ]);
    const de = parseWhatsAppExport("15.03.25, 21:45 - Lena: <Medien ausgeschlossen>\n15.03.25, 21:46 - Jonas: Diese Nachricht wurde gelöscht.");
    expect([de.messages[0].media, de.messages[1].deleted]).toEqual([true, true]);
    const it_ = parseWhatsAppExport("15/03/25, 21:45 - Giulia: <Media omessi>\n15/03/25, 21:46 - Marco: Hai eliminato questo messaggio");
    expect([it_.messages[0].media, it_.messages[1].deleted]).toEqual([true, true]);
  });

  it("parses Turkish Android exports (dotted day-first dates, media, deleted, edited, system lines)", () => {
    const chat = parseWhatsAppExport(
      [
        "05.03.2024 21:45 - Mesajlar ve aramalar uçtan uca şifrelidir. Bu sohbetin dışında bulunan hiç kimse, WhatsApp bile, bunları okuyamaz ve dinleyemez. Daha fazla bilgi edinmek için dokunun.",
        "05.03.2024 21:45 - Ayşe Yılmaz, \"Aile 🇹🇷\" grubunu oluşturdu",
        "05.03.2024 21:46 - Ayşe Yılmaz sizi ekledi",
        "05.03.2024 21:46 - Ayşe Yılmaz: Selam millet!",
        "Akşam ne yapıyoruz?",
        "Çağrı da geliyor mu?",
        "05.03.2024 21:47 - Çağrı: <Medya dahil edilmedi>",
        "05.03.2024 21:48 - İlker: Bu mesaj silindi",
        "05.03.2024 21:49 - Gülşen: Geliyorum <Bu mesaj düzenlendi>",
        "06.03.2024 08:10 - Oğuz: IMG-20240306-WA0001.jpg (dosya ekli)",
        "06.03.2024 08:11 - Oğuz: <Medya atlandı>",
        "06.03.2024 08:12 - Ayşe Yılmaz gruba Oğuz'u ekledi",
        "06.03.2024 08:13 - İlker gruptan ayrıldı",
        "06.03.2024 08:14 - Gülşen ile olan güvenlik kodunuz değişti. Doğrulamak için dokunun.",
        "06.03.2024 08:15 - Ayşe Yılmaz kaybolan mesajları açtı. Yeni mesajlar gönderildikten 7 gün sonra bu sohbetten kaybolacak.",
        "06.03.2024 08:16 - Gülşen: BU MESAJI SİLDİNİZ",
        "13.03.2024 23:59 - Çağrı: Görüşürüz 👋",
      ].join("\n"),
    );
    expect(chat.dateOrder).toBe("DMY");
    expect(chat.participants).toEqual({ Ayşe: "Ayşe Yılmaz", Çağrı: "Çağrı", İlker: "İlker", Gülşen: "Gülşen", Oğuz: "Oğuz" });
    expect(chat.messages.map((m) => [m.sender, m.media, m.deleted, m.text])).toEqual([
      ["Ayşe", false, false, "Selam millet!\nAkşam ne yapıyoruz?\nÇağrı da geliyor mu?"],
      ["Çağrı", true, false, ""],
      ["İlker", false, true, ""],
      ["Gülşen", false, false, "Geliyorum"],
      ["Oğuz", true, false, ""],
      ["Oğuz", true, false, ""],
      ["Gülşen", false, true, ""],
      ["Çağrı", false, false, "Görüşürüz 👋"],
    ]);
    expect(new Date(chat.messages[0].ts).toISOString()).toBe("2024-03-05T21:46:00.000Z");
    expect(new Date(chat.messages[4].ts).toISOString()).toBe("2024-03-06T08:10:00.000Z");
    expect(new Date(chat.messages[7].ts).toISOString()).toBe("2024-03-13T23:59:00.000Z");
  });

  it("parses Turkish iOS exports and drops their system lines attributed to the group or contact", () => {
    const chat = parseWhatsAppExport(
      [
        `[05.03.2024 21:45:12] Aile: ${LRM}Mesajlar ve aramalar uçtan uca şifrelidir. Bu sohbetin dışında bulunan hiç kimse, WhatsApp bile, bunları okuyamaz ve dinleyemez.`,
        `[05.03.2024 21:45:13] Aile: ${LRM}Ayşe Yılmaz, "Aile" grubunu oluşturdu`,
        `[05.03.2024 21:45:14] Aile: ${LRM}Ayşe Yılmaz sizi ekledi`,
        "[05.03.2024 21:46:01] Ayşe Yılmaz: Herkese merhaba",
        "nasılsınız?",
        `[05.03.2024 21:47:10] Çağrı: ${LRM}görüntü dahil edilmedi`,
        `[05.03.2024 21:47:20] Çağrı: harika manzara ${LRM}fotoğraf dahil edilmedi`,
        `[05.03.2024 21:48:00] İlker: ${LRM}ses dahil edilmedi`,
        `[05.03.2024 21:48:30] İlker: ${LRM}Bu mesaj silindi.`,
        `[05.03.2024 21:49:00] Gülşen: tamam ${LRM}<Bu mesaj düzenlendi>`,
        `[05.03.2024 21:50:00] Oğuz: ${LRM}Cevapsız sesli arama`,
        `[05.03.2024 21:51:00] Oğuz: ${LRM}çıkartma dahil edilmedi`,
        `[05.03.2024 21:52:00] Aile: ${LRM}İlker gruptan ayrıldı`,
        `[05.03.2024 21:53:00] Aile: ${LRM}Ayşe Yılmaz kaybolan mesajları açtı.`,
        // LRM lost (copy-pasted export): still dropped by the Turkish safety net
        "[05.03.2024 21:54:00] Oğuz: Cevapsız görüntülü arama",
        "[05.03.2024 21:55:00] Oğuz: Bu kişiyi engellediniz.",
        `[05.03.2024 21:56:00] Gülşen: ${LRM}Bu mesajı sildiniz.`,
        `[17.03.2024 09:00:05] Oğuz: ${LRM}sunum.pdf • ${LRM}3 sayfa ${LRM}belge dahil edilmedi`,
      ].join("\n"),
    );
    expect(chat.dateOrder).toBe("DMY");
    expect(chat.participants).toEqual({ Ayşe: "Ayşe Yılmaz", Çağrı: "Çağrı", İlker: "İlker", Gülşen: "Gülşen", Oğuz: "Oğuz" });
    expect(chat.messages.map((m) => [m.sender, m.media, m.deleted, m.text])).toEqual([
      ["Ayşe", false, false, "Herkese merhaba\nnasılsınız?"],
      ["Çağrı", true, false, ""],
      ["Çağrı", true, false, "harika manzara"],
      ["İlker", true, false, ""],
      ["İlker", false, true, ""],
      ["Gülşen", false, false, "tamam"],
      ["Oğuz", true, false, ""],
      ["Gülşen", false, true, ""],
      ["Oğuz", true, false, ""],
    ]);
    expect(new Date(chat.messages[0].ts).toISOString()).toBe("2024-03-05T21:46:01.000Z");
    expect(new Date(chat.messages[8].ts).toISOString()).toBe("2024-03-17T09:00:05.000Z");
  });

  // Turkish iOS placeholders: [line, media, deleted, text left]
  const TR_MARKERS: [string, boolean, boolean, string][] = [
    [`${LRM}video dahil edilmedi`, true, false, ""],
    [`${LRM}GIF dahil edilmedi`, true, false, ""],
    [`${LRM}Kişi kartı dahil edilmedi`, true, false, ""],
    [`${LRM}Görüntü dahil edilmedi`, true, false, ""],
    [`${LRM}Bu mesajı sildin.`, false, true, ""],
  ];
  it.each(TR_MARKERS)("detects the Turkish iOS marker %s", (line, media, deleted, text) => {
    const chat = parseWhatsAppExport(`[01.02.2024 21:45:03] Oğuz: selam\n[01.02.2024 21:46:03] Oğuz: ${line}`);
    expect(chat.messages).toHaveLength(2);
    expect(chat.messages[1]).toMatchObject({ media, deleted, text });
  });

  it("keeps Turkish exports day-first when every day is ≤ 12, and reads ÖÖ/ÖS 12-hour times", () => {
    const chat = parseWhatsAppExport(
      ["03.04.2024 09:15 ÖS - Ayşe: geldim", "04.04.2024 12:05 ÖÖ - Oğuz: uyuyorum", "[05.04.2024 08:00:00 ÖÖ] İlker: günaydın"].join("\n"),
    );
    expect(chat.dateOrder).toBe("DMY");
    expect(chat.messages.map((m) => new Date(m.ts).toISOString())).toEqual([
      "2024-04-03T21:15:00.000Z",
      "2024-04-04T00:05:00.000Z",
      "2024-04-05T08:00:00.000Z",
    ]);
    expect(Object.keys(chat.participants).sort()).toEqual(["Ayşe", "Oğuz", "İlker"].sort());
  });

  it("parses Latin American 12-hour exports with 'p. m.'", () => {
    const chat = parseWhatsAppExport("15/3/25, 9:45 p. m. - Sofía: hola\n15/3/25, 9:46 a. m. - Mateo: <Multimedia omitido>");
    expect(chat.dateOrder).toBe("DMY");
    expect(new Date(chat.messages[0].ts).toISOString()).toBe("2025-03-15T09:46:00.000Z");
    expect(new Date(chat.messages[1].ts).toISOString()).toBe("2025-03-15T21:45:00.000Z");
    expect(chat.messages[0].media).toBe(true);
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

  it("keeps each chat's own words in topWords, in every language", () => {
    const words = (msgs: string[]) =>
      computeStats(parseWhatsAppExport(msgs.map((m, i) => `15.03.25, 10:${String(i).padStart(2, "0")} - Lena: ${m}`).join("\n"))).topWords.map(([w]) => w);
    const de = words(Array(25).fill("ich hab das nicht gesagt, Günther ist schon wieder gelb hahaha"));
    expect(de).toEqual(expect.arrayContaining(["günther", "gelb"]));
    expect(de).not.toEqual(expect.arrayContaining(["ich"]));
    expect(de.some((w) => ["hab", "das", "nicht", "gesagt", "ist", "schon", "wieder", "hahaha"].includes(w))).toBe(false);
    const multi = words([
      ...Array(5).fill("vale tío que no llego en 5 jajajsjs"),
      ...Array(5).fill("cmq sono già sul treno ahahahah"),
      ...Array(5).fill("gente vc tá vindo pro churrasco? kkkkkk"),
      ...Array(5).fill("i'm literally feeding Gerald rn lmaooo https://www.instagram.com/reel/abc"),
    ]);
    expect(multi.sort()).toEqual(["churrasco", "feeding", "gente", "gerald", "literally", "llego", "treno", "tío", "vindo"].sort());
  });

  it("computes per-person stats", () => {
    const s = computeStats(chat);
    expect(s.totalMessages).toBe(280);
    expect(s.activeDays).toBe(28);
    expect(s.longestStreakDays).toBe(28);
    const karim = s.participants.find((p) => p.alias === "Karim")!;
    expect(karim.messages).toBe(140);
    expect(karim.conversationsStarted).toBe(28);
    expect(karim.medianReplyMinutes).toBe(60);
    expect(karim.medianReplySeconds).toBe(3600);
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

describe("reply time after a silence", () => {
  it("ignores live back-and-forth and measures answers to reach-outs", () => {
    const t = Date.UTC(2024, 0, 1, 10);
    const MIN = 60_000;
    const msg = (sender: string, at: number) => ({ ts: t + at, sender, text: "x", media: false, deleted: false });
    const stats = computeStats({
      participants: { A: "A", B: "B" },
      dateOrder: "DMY",
      skippedLines: 0,
      messages: [
        msg("A", 0),
        msg("B", 10_000), // live: 10 s
        msg("A", 20_000),
        msg("A", 120 * MIN), // A reaches out after ~2 h of silence
        msg("B", 140 * MIN), // B answers in 20 min
        msg("B", 300 * MIN), // B reaches out
        msg("A", 305 * MIN), // A answers in 5 min
      ],
    });
    const by = Object.fromEntries(stats.participants.map((p) => [p.alias, p]));
    expect(by.B.medianRelaunchReplySeconds).toBe(1200);
    expect(by.A.medianRelaunchReplySeconds).toBe(300);
    expect(by.B.medianReplySeconds).toBeLessThan(1200);
  });
});
