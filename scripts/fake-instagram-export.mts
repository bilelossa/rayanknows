// Builds a fake Instagram "Download your information" export (JSON) for testing the upload flow.
//   npx tsx scripts/fake-instagram-export.mts public/dev-ig.zip
// Inès owns the export. It has: Yanis (two threads, merged by the picker), a group, a deleted account
// ("Utilisateur Instagram"), a message request and conversations too short to analyse.
import JSZip from "jszip";
import { writeFile } from "node:fs/promises";

const moji = (s: string) => String.fromCharCode(...new TextEncoder().encode(s));
const lines = ["t'es où ?", "chez moi pourquoi", "comme ça", "« comme ça » à 1h du mat ?", "bon ok tu me manques", "🙄", "désolé pour samedi", "on en parle demain", "promis j'appelle", "tu dis ça à chaque fois", "cette fois c'est vrai 😭", "ok", "ne me fais pas le « ok »", "bonne nuit"];
const start = Date.UTC(2026, 5, 1, 20, 0);
const chatter = (a: string, b: string, n: number, from = start) =>
  Array.from({ length: n }, (_, i) => ({
    sender_name: moji(i % 2 ? b : a),
    timestamp_ms: from + i * 37 * 60_000,
    ...(i % 13 === 7 ? { photos: [{ uri: "photo.jpg" }] } : { content: moji(lines[i % lines.length]) }),
  })).reverse();
const thread = (participants: string[], messages: object[], title = participants[0]) =>
  JSON.stringify({ participants: participants.map((name) => ({ name: moji(name) })), title: moji(title), is_still_participant: true, magic_words: [], messages });

const zip = new JSZip();
const box = "your_instagram_activity/messages";
zip.file(`${box}/inbox/yanis_9981/message_1.json`, thread(["Yanis", "Inès"], chatter("Yanis", "Inès", 160)));
zip.file(`${box}/inbox/yanis_9982/message_1.json`, thread(["Yanis", "Inès"], chatter("Yanis", "Inès", 12, start + 90 * 86_400_000)));
zip.file(`${box}/inbox/utilisateurinstagram_5521/message_1.json`, thread(["Utilisateur Instagram", "Inès"], chatter("Inès", "Utilisateur Instagram", 130, Date.UTC(2024, 1, 3, 18))));
zip.file(`${box}/inbox/lespotes_123/message_1.json`, thread(["Sam", "Inès", "Lou"], [{ sender_name: "Sam", timestamp_ms: start, content: "on sort ?" }], moji("Les potes 🔥")));
zip.file(`${box}/inbox/lou_777/message_1.json`, thread(["Lou", "Inès"], chatter("Lou", "Inès", 30, Date.UTC(2025, 8, 1))));
zip.file(`${box}/message_requests/inconnu_4242/message_1.json`, thread(["Inconnu", "Inès"], [{ sender_name: "Inconnu", timestamp_ms: start, content: "salut, on se connaît ?" }]));
await writeFile(process.argv[2] ?? "dev-ig.zip", await zip.generateAsync({ type: "uint8array" }));
console.log("ok");
