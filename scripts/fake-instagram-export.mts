// Builds a fake Instagram "Download your information" export (JSON) for testing the upload flow.
//   npx tsx scripts/fake-instagram-export.mts public/dev-ig.zip
import JSZip from "jszip";
import { writeFile } from "node:fs/promises";

const moji = (s: string) => String.fromCharCode(...new TextEncoder().encode(s));
const lines = ["t'es où ?", "chez moi pourquoi", "comme ça", "« comme ça » à 1h du mat ?", "bon ok tu me manques", "🙄", "désolé pour samedi", "on en parle demain", "promis j'appelle", "tu dis ça à chaque fois", "cette fois c'est vrai 😭", "ok", "ne me fais pas le « ok »", "bonne nuit"];
const start = Date.UTC(2026, 5, 1, 20, 0);
const messages = Array.from({ length: 60 }, (_, i) => ({
  sender_name: moji(i % 2 ? "Inès" : "Yanis"),
  timestamp_ms: start + i * 37 * 60_000,
  ...(i % 13 === 7 ? { photos: [{ uri: "photo.jpg" }] } : { content: moji(lines[i % lines.length]) }),
})).reverse();
const zip = new JSZip();
zip.file("your_instagram_activity/messages/inbox/yanis_9981/message_1.json", JSON.stringify({ participants: [{ name: "Yanis" }, { name: moji("Inès") }], title: "Yanis", messages }));
zip.file(
  "your_instagram_activity/messages/inbox/lespotes_123/message_1.json",
  JSON.stringify({ participants: [{ name: "Sam" }, { name: moji("Inès") }, { name: "Lou" }], title: moji("Les potes 🔥"), messages: [{ sender_name: "Sam", timestamp_ms: start, content: "on sort ?" }] }),
);
await writeFile(process.argv[2] ?? "dev-ig.zip", await zip.generateAsync({ type: "uint8array" }));
console.log("ok");
