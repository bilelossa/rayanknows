import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { openZip, type Archive } from "./archive";
import {
  fixText,
  instagramBundle,
  isHtmlInstagramExport,
  isInstagramExport,
  listInstagramThreads,
  MIN_MESSAGES,
  ownerAlias,
  parseInstagramBundle,
} from "./instagram";

// Instagram writes UTF-8 bytes as Latin-1 code points
const moji = (s: string) => String.fromCharCode(...new TextEncoder().encode(s));
const t0 = Date.UTC(2026, 0, 10, 21, 0);
const MIN = 60_000;
const ROOT = "your_instagram_activity/messages";

type Msg = Record<string, unknown> & { sender_name: string; timestamp_ms: number };
type Thread = { participants: string[]; title?: string; messages: Msg[] };

/** Thread files as Instagram writes them: newest message first, mojibake names */
function threadJson(t: Thread) {
  return JSON.stringify({
    participants: t.participants.map((name) => ({ name: moji(name) })),
    title: moji(t.title ?? t.participants[0]),
    is_still_participant: true,
    thread_path: "",
    magic_words: [],
    // Equal timestamps: the later message comes first too
    messages: [...t.messages]
      .reverse()
      .sort((a, b) => b.timestamp_ms - a.timestamp_ms)
      .map((m) => ({ ...m, sender_name: moji(m.sender_name), ...(typeof m.content === "string" ? { content: moji(m.content) } : {}) })),
  });
}

/** An unzipped export: { "inbox/x_1/message_1.json": thread } */
function archive(files: Record<string, Thread | string>): Archive {
  const map = new Map(Object.entries(files).map(([k, v]) => [`${ROOT}/${k}`, typeof v === "string" ? v : threadJson(v)]));
  return { names: [...map.keys()], text: async (n) => map.get(n)! };
}

/** n alternating text messages between two people, one minute apart */
const chatter = (a: string, b: string, n: number, start = t0) =>
  Array.from({ length: n }, (_, i): Msg => ({ sender_name: i % 2 ? b : a, timestamp_ms: start + i * MIN, content: `message ${i}` }));

async function exportZip() {
  const zip = new JSZip();
  zip.file(
    `${ROOT}/inbox/yanis_123/message_1.json`,
    threadJson({
      participants: ["Yanis", "Inès"],
      messages: [
        { sender_name: "Inès", timestamp_ms: t0 + 3 * MIN, content: "tu viens ce soir ? 😂" },
        { sender_name: "Yanis", timestamp_ms: t0 + 2 * MIN, content: "ouais j'arrive, désolé" },
        { sender_name: "Yanis", timestamp_ms: t0 + MIN, photos: [{ uri: "x.jpg" }] },
        { sender_name: "Inès", timestamp_ms: t0, content: "Inès a envoyé une pièce jointe." },
        { sender_name: "Yanis", timestamp_ms: t0 - MIN, content: "Liked a message" },
        { sender_name: "Yanis", timestamp_ms: t0 - 2 * MIN, call_duration: 120, content: "Audio call ended" },
        { sender_name: "Yanis", timestamp_ms: t0 - 3 * MIN, is_unsent: true },
      ],
    }),
  );
  zip.file(`${ROOT}/inbox/potes_456/message_1.json`, threadJson({ participants: ["A", "B"], title: "Les potes 🔥", messages: [{ sender_name: "A", timestamp_ms: t0, content: "salut" }] }));
  return openZip(new Blob([await zip.generateAsync({ type: "blob" })]));
}

describe("instagram export", () => {
  it("repairs Instagram's broken accents and emojis", () => {
    expect(fixText(moji("désolé 😂"))).toBe("désolé 😂");
    expect(fixText("déjà propre")).toBe("déjà propre");
  });

  it("lists every conversation, short ones included, with the count Rayan will read", async () => {
    const zip = await exportZip();
    expect(isInstagramExport(zip)).toBe(true);
    expect(isHtmlInstagramExport(zip)).toBe(false);
    const { threads } = await listInstagramThreads(zip, { all: true });
    // The wizard greys out conversations under MIN_MESSAGES instead of hiding them
    expect(threads.map((t) => [t.id, t.messages])).toEqual([
      ["inbox/yanis_123", 5],
      ["inbox/potes_456", 1],
    ]);
    expect(threads.every((t) => t.messages < MIN_MESSAGES)).toBe(true);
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

  it("leaves out Instagram's own lines and keeps what people sent", async () => {
    // Shapes seen in a real French-language export (calls in English, attachments in French)
    const zip = archive({
      "inbox/sam_1/message_1.json": {
        participants: ["Sam Martin", "Moi Test"],
        messages: [
          { sender_name: "Moi Test", timestamp_ms: t0, content: "Vous avez envoyé une pièce jointe.", share: { link: "https://www.instagram.com/reel/x/", original_content_owner: "someone" } },
          { sender_name: "Moi Test", timestamp_ms: t0 + 1 * MIN, content: "Vous avez envoyé une pièce jointe." },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 2 * MIN, content: "Sam a envoyé une pièce jointe.", share: { link: "https://www.instagram.com/p/y/" } },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 3 * MIN, content: "Sam Martin a partagé une story.", share: { link: "https://www.instagram.com/stories/z/" } },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 4 * MIN, content: "😍", share: { link: "https://www.instagram.com/reel/w/" } },
          { sender_name: "Moi Test", timestamp_ms: t0 + 5 * MIN, content: "You started an audio call" },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 6 * MIN, content: "Audio call started" },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 7 * MIN, content: "Video chat started" },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 8 * MIN, content: "Audio call ended", call_duration: 0 },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 9 * MIN, content: "Reacted ❤️ to your message " },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 10 * MIN, content: "sam.martin42 started a video chat" },
          { sender_name: "Moi Test", timestamp_ms: t0 + 11 * MIN, content: "You can now message and call each other and see info like Active Status and when you've read messages." },
          { sender_name: "Moi Test", timestamp_ms: t0 + 12 * MIN, content: "You changed the theme to Love" },
          // No content and no attachment field: a sticker or GIF the export doesn't describe
          { sender_name: "Sam Martin", timestamp_ms: t0 + 13 * MIN },
          { sender_name: "Sam Martin", timestamp_ms: t0 + 14 * MIN, audio_files: [{ uri: "a.mp4" }] },
          { sender_name: "Moi Test", timestamp_ms: t0 + 15 * MIN, content: "ptit chat ce soir ?" },
          { sender_name: "Moi Test", timestamp_ms: t0 + 16 * MIN, content: "https://example.com/lien" },
        ],
      },
    });
    const bundle = await instagramBundle(zip, "inbox/sam_1");
    expect(bundle.messages.map((m) => [m.sender, m.text, m.media])).toEqual([
      ["Moi Test", "", true],
      ["Moi Test", "", true],
      ["Sam Martin", "", true],
      ["Sam Martin", "", true],
      ["Sam Martin", "😍", true],
      ["Sam Martin", "", true],
      ["Sam Martin", "", true],
      ["Moi Test", "ptit chat ce soir ?", false],
      ["Moi Test", "https://example.com/lien", false],
    ]);
    const { threads } = await listInstagramThreads(zip, { all: true });
    expect(threads[0].messages).toBe(bundle.messages.length);
  });

  it("never offers a conversation that drops under the floor once cleaned", async () => {
    const calls = Array.from({ length: 3 }, (_, i): Msg => ({ sender_name: "Lou", timestamp_ms: t0 - (i + 1) * MIN, content: "Audio call ended", call_duration: 30 }));
    const zip = archive({ "inbox/lou_1/message_1.json": { participants: ["Lou", "Moi"], messages: [...chatter("Lou", "Moi", MIN_MESSAGES - 1), ...calls] } });
    const { threads } = await listInstagramThreads(zip, { all: true });
    expect(threads[0].messages).toBe(MIN_MESSAGES - 1);
  });

  it("finds the account holder and titles conversations after the other people", async () => {
    const zip = archive({
      "inbox/lou_1/message_1.json": { participants: ["Lou", "Moi"], messages: chatter("Lou", "Moi", 30) },
      "inbox/sam_2/message_1.json": { participants: ["Sam", "Moi"], messages: chatter("Sam", "Moi", 25) },
      "inbox/loumoisam_3/message_1.json": { participants: ["Lou", "Moi", "Sam"], title: "Lou, Moi, Sam", messages: chatter("Sam", "Lou", 22) },
      "inbox/potes_4/message_1.json": { participants: ["Lou", "Moi", "Sam"], title: "Les potes", messages: chatter("Moi", "Lou", 21) },
    });
    const { threads, owner } = await listInstagramThreads(zip, { all: true });
    expect(owner).toBe("Moi");
    expect(threads.map((t) => [t.title, t.group])).toEqual([
      ["Lou", false],
      ["Sam", false],
      ["Lou, Sam", true],
      ["Les potes", true],
    ]);
    const chat = parseInstagramBundle(await instagramBundle(zip, threads[0]));
    expect(ownerAlias(chat, owner)).toBe("Moi");
  });

  it("finds the account holder of a single conversation from Instagram's “You…” lines", async () => {
    const zip = archive({
      "inbox/lou_1/message_1.json": {
        participants: ["Lou", "Moi"],
        messages: [...chatter("Lou", "Moi", 30), { sender_name: "Moi", timestamp_ms: t0 + 40 * MIN, content: "Vous avez envoyé une pièce jointe." }],
      },
    });
    expect((await listInstagramThreads(zip, { all: true })).owner).toBe("Moi");
  });

  it("reads message requests and merges two threads with the same person", async () => {
    const early = chatter("Lou", "Moi", 30);
    const late = chatter("Lou", "Moi", 10, t0 + 100 * MIN);
    const zip = archive({
      "inbox/lou_1/message_1.json": { participants: ["Lou", "Moi"], messages: early },
      // Same person in a second thread (re-created or end-to-end encrypted), one message in both
      "inbox/lou_2/message_1.json": { participants: ["Lou", "Moi"], messages: [early[29], ...late] },
      "inbox/sam_3/message_1.json": { participants: ["Sam", "Moi"], messages: chatter("Sam", "Moi", 3) },
      "message_requests/inconnu_4/message_1.json": { participants: ["Inconnu", "Moi"], messages: [{ sender_name: "Inconnu", timestamp_ms: t0, content: "salut" }] },
    });
    expect(isInstagramExport(archive({ "message_requests/x_1/message_1.json": "{}" }))).toBe(true);
    const { threads } = await listInstagramThreads(zip, { all: true });
    expect(threads.map((t) => [t.id, t.messages, t.request])).toEqual([
      ["inbox/lou_1+inbox/lou_2", 40, false],
      ["inbox/sam_3", 3, false],
      ["message_requests/inconnu_4", 1, true],
    ]);
    const bundle = await instagramBundle(zip, threads[0]);
    expect(bundle.messages).toHaveLength(40);
    expect(bundle.messages.every((m, i) => !i || m.ts >= bundle.messages[i - 1].ts)).toBe(true);
  });

  it("helps recognise deleted accounts without merging them", async () => {
    const zip = archive({
      "inbox/utilisateurinstagram_1/message_1.json": {
        participants: ["Utilisateur Instagram", "Moi"],
        messages: [...chatter("Moi", "Utilisateur Instagram", 24), { sender_name: "Moi", timestamp_ms: t0 + 50 * MIN, content: "dernier mot de moi" }],
      },
      "inbox/utilisateurinstagram_2/message_1.json": {
        participants: ["Utilisateur Instagram", "Moi"],
        messages: [
          ...chatter("Moi", "Utilisateur Instagram", 21),
          { sender_name: "Utilisateur Instagram", timestamp_ms: t0 + 60 * MIN, content: "ancien.pseudo started an audio call" },
        ],
      },
      "inbox/lou_3/message_1.json": { participants: ["Lou", "Moi"], messages: chatter("Lou", "Moi", 30) },
    });
    const { threads, owner } = await listInstagramThreads(zip, { all: true });
    expect(owner).toBe("Moi");
    const unknown = threads.filter((t) => t.unknown);
    expect(unknown.map((t) => [t.title, t.messages, t.snippet?.text])).toEqual([
      ["Utilisateur Instagram", 25, "message 23"],
      ["Utilisateur Instagram (@ancien.pseudo)", 21, "message 19"],
    ]);
    expect(unknown[0].firstTs).toBe(t0);
    expect(unknown[0].lastTs).toBe(t0 + 50 * MIN);
  });

  it("reads a thread split over several files in order", async () => {
    const all = chatter("Lou", "Moi", 30);
    // message_1 holds the newest messages; two messages share a timestamp
    all[11].timestamp_ms = all[10].timestamp_ms;
    const zip = archive({
      "inbox/lou_1/message_10.json": { participants: ["Lou", "Moi"], messages: all.slice(0, 10) },
      "inbox/lou_1/message_2.json": { participants: ["Lou", "Moi"], messages: all.slice(10, 20) },
      "inbox/lou_1/message_1.json": { participants: ["Lou", "Moi"], messages: all.slice(20) },
    });
    const bundle = await instagramBundle(zip, "inbox/lou_1");
    expect(bundle.messages.map((m) => m.text)).toEqual(all.map((m) => m.content));
  });

  it("spots HTML exports, which we can't read", async () => {
    const zip = new JSZip();
    zip.file("messages/inbox/x_1/message_1.html", "<html></html>");
    expect(isHtmlInstagramExport(await openZip(new Blob([await zip.generateAsync({ type: "blob" })])))).toBe(true);
  });

  it("only offers accepted conversations long enough for a report", async () => {
    const zip = archive({
      "inbox/long_1/message_1.json": { participants: ["Sam", "Bilel"], messages: chatter("Sam", "Bilel", MIN_MESSAGES) },
      "inbox/short_2/message_1.json": { participants: ["Lou", "Bilel"], messages: chatter("Lou", "Bilel", MIN_MESSAGES - 1) },
      "message_requests/spam_3/message_1.json": { participants: ["Spam", "Bilel"], messages: chatter("Spam", "Bilel", MIN_MESSAGES + 50) },
    });
    const { threads } = await listInstagramThreads(zip);
    expect(threads.map((t) => t.title)).toEqual(["Sam"]);
  });

  it("names a hidden account after the first name the holder keeps using", async () => {
    const lines = ["salut Sarah", "Sarah, t'es où ?", "merci Sarah !", "ok", "bonne nuit Sarah"];
    const messages = Array.from({ length: MIN_MESSAGES + 20 }, (_, i): Msg => ({
      sender_name: i % 2 ? "Utilisateur Instagram" : "Bilel",
      timestamp_ms: t0 + i * MIN,
      content: i % 2 ? `réponse ${i}` : lines[(i / 2) % lines.length],
    }));
    const zip = archive({
      "inbox/utilisateurinstagram_1/message_1.json": { participants: ["Utilisateur Instagram", "Bilel"], messages },
      "inbox/other_2/message_1.json": { participants: ["Sam", "Bilel"], messages: chatter("Sam", "Bilel", MIN_MESSAGES) },
    });
    const { threads } = await listInstagramThreads(zip);
    const hidden = threads.find((t) => t.unknown)!;
    expect(hidden.guessedName).toBe("Sarah");
    expect(hidden.title).toBe("Sarah ?");
    const chat = parseInstagramBundle(await instagramBundle(zip, hidden));
    expect(Object.values(chat.participants).sort()).toEqual(["Bilel", "Sarah"]);
  });
});
