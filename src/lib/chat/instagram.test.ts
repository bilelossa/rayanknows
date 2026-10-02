import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { openZip } from "./archive";
import { fixText, instagramBundle, isHtmlInstagramExport, isInstagramExport, listInstagramThreads, parseInstagramBundle } from "./instagram";

// Instagram writes UTF-8 bytes as Latin-1 code points
const moji = (s: string) => String.fromCharCode(...new TextEncoder().encode(s));
const t0 = Date.UTC(2026, 0, 10, 21, 0);

async function exportZip() {
  const zip = new JSZip();
  zip.file(
    "your_instagram_activity/messages/inbox/yanis_123/message_1.json",
    JSON.stringify({
      participants: [{ name: "Yanis" }, { name: moji("Inès") }],
      title: "Yanis",
      messages: [
        { sender_name: moji("Inès"), timestamp_ms: t0 + 180_000, content: moji("tu viens ce soir ? 😂") },
        { sender_name: "Yanis", timestamp_ms: t0 + 120_000, content: moji("ouais j'arrive, désolé") },
        { sender_name: "Yanis", timestamp_ms: t0 + 60_000, photos: [{ uri: "x.jpg" }] },
        { sender_name: moji("Inès"), timestamp_ms: t0, content: moji("Inès a envoyé une pièce jointe.") },
        { sender_name: "Yanis", timestamp_ms: t0 - 60_000, content: "Liked a message" },
        { sender_name: "Yanis", timestamp_ms: t0 - 120_000, call_duration: 120, content: "Yanis started a video call" },
        { sender_name: "Yanis", timestamp_ms: t0 - 180_000, is_unsent: true },
      ],
    }),
  );
  zip.file(
    "your_instagram_activity/messages/inbox/potes_456/message_1.json",
    JSON.stringify({ participants: [{ name: "A" }, { name: "B" }], title: moji("Les potes 🔥"), messages: [{ sender_name: "A", timestamp_ms: t0, content: "salut" }] }),
  );
  return openZip(new Blob([await zip.generateAsync({ type: "blob" })]));
}

describe("instagram export", () => {
  it("repairs Instagram's broken accents and emojis", () => {
    expect(fixText(moji("désolé 😂"))).toBe("désolé 😂");
    expect(fixText("déjà propre")).toBe("déjà propre");
  });

  it("only offers conversations long enough to analyse", async () => {
    const zip = await exportZip();
    expect(isInstagramExport(zip)).toBe(true);
    expect(isHtmlInstagramExport(zip)).toBe(false);
    const threads = await listInstagramThreads(zip);
    // Under 20 messages a conversation can't be analysed, so it isn't offered
    expect(threads).toEqual([]);
  });

  it("turns a conversation into a chat like WhatsApp's", async () => {
    const chat = parseInstagramBundle(await instagramBundle(await exportZip(), "yanis_123"));
    expect(chat.participants).toEqual({ Yanis: "Yanis", Inès: "Inès" });
    expect(chat.source).toBe("instagram");
    expect(chat.messages.map((m) => [m.sender, m.text, m.media, m.deleted])).toEqual([
      ["Yanis", "", false, true],
      ["Inès", "", true, false],
      ["Yanis", "", true, false],
      ["Yanis", "ouais j'arrive, désolé", false, false],
      ["Inès", "tu viens ce soir ? 😂", false, false],
    ]);
  });

  it("spots HTML exports, which we can't read", async () => {
    const zip = new JSZip();
    zip.file("messages/inbox/x_1/message_1.html", "<html></html>");
    expect(isHtmlInstagramExport(await openZip(new Blob([await zip.generateAsync({ type: "blob" })])))).toBe(true);
  });
});
