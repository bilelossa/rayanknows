// Writes a conversation sent on the site to a local text file, to check a bug by eye.
// What is stored is the conversation as the site parsed it (not the original export file): messages,
// senders and dates as Rayan received them. Prints only counts, never the messages.
//   NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env.local scripts/export-chat.mts <chat id or its first 8 characters>
import { writeFile } from "node:fs/promises";
import { db, getRecord, loadChat } from "../src/lib/store";

const arg = process.argv[2]?.trim();
if (!arg) throw new Error("Donne l'identifiant de la conversation (ou ses 8 premiers caractères, comme dans l'admin)");

let id = arg;
if (arg.length < 36) {
  // The admin shows the first 8 characters: find the full id among the latest chats
  const { data, error } = await db().from("chats").select("id").order("created_at", { ascending: false }).limit(5000);
  if (error) throw error;
  const hits = (data ?? []).filter((r) => r.id.startsWith(arg.toLowerCase()));
  if (hits.length !== 1) throw new Error(hits.length ? `${hits.length} conversations commencent par ${arg}` : `Aucune conversation ne commence par ${arg}`);
  id = hits[0].id;
}

const record = await getRecord(id);
if (!record) throw new Error(`Conversation ${id} introuvable`);
const chat = await loadChat(id);

const date = (ts: number) => new Date(ts).toLocaleString("fr-FR", { timeZone: "Europe/Paris" });
const lines = chat.messages.map((m) => `[${date(m.ts)}] ${m.sender}: ${m.deleted ? "[message supprimé]" : m.media ? `[média]${m.text ? " " + m.text : ""}` : m.text}`);
const header = [
  `Conversation ${id}`,
  `Source : ${chat.source ?? "whatsapp"} · format des dates : ${chat.dateOrder} · lignes ignorées à la lecture : ${chat.skippedLines}`,
  `Participants (alias → nom dans l'export) : ${Object.entries(chat.participants).map(([a, n]) => `${a} → ${n}`).join(", ")}`,
  `Envoyée le ${date(Date.parse(record.createdAt))} · ${chat.messages.length} messages`,
  "",
];
const out = `conversation-${id.slice(0, 8)}.txt`;
await writeFile(out, [...header, ...lines].join("\n"));

const first = chat.messages[0]?.ts;
const last = chat.messages.at(-1)?.ts;
console.log(`Écrit dans ${out}`);
console.log(`${chat.messages.length} messages, ${Object.keys(chat.participants).length} participants, ${chat.skippedLines} lignes ignorées`);
if (first && last) console.log(`Du ${date(first)} au ${date(last)}`);
