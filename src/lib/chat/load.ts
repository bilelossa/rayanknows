import JSZip from "jszip";
import { folderArchive, isZipBlob, openZip, type Archive } from "./archive";
import { MIN_MESSAGES, isHtmlInstagramExport, isInstagramExport, listInstagramThreads, parseInstagramBundle, type InstagramBundle, type InstagramExport } from "./instagram";
import { parseWhatsAppExport } from "./parse";
import type { ParsedChat } from "./types";

export const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;

/** `message` is a key of the translated errors (messages.errors) */
export class ExportError extends Error {
  constructor(public code: "noTxtInZip" | "notWhatsApp" | "htmlExport" | "noConversation" | "tooShort") {
    super(code);
  }
}

/** What the person dropped: one chat (WhatsApp, or an Instagram conversation already picked), or an Instagram export to pick from */
export type Upload = { kind: "chat"; chat: ParsedChat; file: File } | ({ kind: "instagram"; zip: Archive } & InstagramExport);

const isZip = (bytes: Uint8Array) => bytes[0] === 0x50 && bytes[1] === 0x4b;

/** Browser side: an unzipped export folder (only its .json files are passed in) */
export async function readFolderUpload(files: { path: string; file: File }[]): Promise<Upload> {
  const zip = folderArchive(files);
  if (!isInstagramExport(zip)) throw new ExportError("notWhatsApp");
  const found = await listInstagramThreads(zip);
  if (!found.threads.length) throw new ExportError("noConversation");
  return { kind: "instagram", zip, ...found };
}

/** Browser side: reads any supported file without loading big zips into memory */
export async function readUpload(file: File): Promise<Upload> {
  if (await isZipBlob(file)) {
    const zip = await openZip(file);
    if (isHtmlInstagramExport(zip)) throw new ExportError("htmlExport");
    if (isInstagramExport(zip)) {
      const found = await listInstagramThreads(zip);
      if (!found.threads.length) throw new ExportError("noConversation");
      return { kind: "instagram", zip, ...found };
    }
    // WhatsApp zip: only its .txt is read (iOS names it _chat.txt)
    const txt = zip.names
      .filter((n) => n.toLowerCase().endsWith(".txt") && !n.startsWith("__MACOSX"))
      .sort((a, b) => Number(b.endsWith("_chat.txt")) - Number(a.endsWith("_chat.txt")))[0];
    if (!txt) throw new ExportError("noTxtInZip");
    const text = await zip.text(txt);
    return { kind: "chat", chat: await loadExport(new TextEncoder().encode(text)), file: await slimFile(text) };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const chat = await loadExport(bytes);
  return { kind: "chat", chat, file: isZip(bytes) ? file : await slimFile(new TextDecoder("utf-8").decode(bytes)) };
}

/** Requests to the site are capped (Vercel: 4.5 MB): text over this is sent zipped */
const PLAIN_MAX = 3 * 1024 * 1024;

/**
 * What is uploaded for a WhatsApp chat: its text only. An iPhone export "with media" is a zip of every
 * photo and video (one was 1.5 GB) and was refused by the server; a long chat's text is zipped (~5x smaller).
 */
async function slimFile(text: string): Promise<File> {
  if (text.length < PLAIN_MAX) return new File([text], "_chat.txt", { type: "text/plain" });
  const zip = new JSZip();
  zip.file("_chat.txt", text);
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } });
  return new File([blob], "chat.zip", { type: "application/zip" });
}

/**
 * Server side (and browser for single chats): a WhatsApp export (.txt or .zip; iOS exports are
 * zipped, even "without media"), or the bundle of one Instagram conversation built in the browser.
 */
export async function loadExport(bytes: Uint8Array): Promise<ParsedChat> {
  let text: string;
  if (isZip(bytes)) {
    const zip = await JSZip.loadAsync(bytes);
    const txt = Object.values(zip.files)
      .filter((f) => !f.dir && f.name.toLowerCase().endsWith(".txt") && !f.name.startsWith("__MACOSX"))
      // iOS names it _chat.txt; Android "WhatsApp Chat with X.txt"
      .sort((a, b) => Number(b.name.endsWith("_chat.txt")) - Number(a.name.endsWith("_chat.txt")));
    if (!txt.length) throw new ExportError("noTxtInZip");
    text = await txt[0].async("string");
  } else {
    text = new TextDecoder("utf-8").decode(bytes);
  }

  const chat = text.trimStart().startsWith("{") ? fromBundle(text) : parseWhatsAppExport(text);
  // A handful of lines: not a chat export at all. Under 100 messages: real, but too thin for a report
  if (chat.messages.length < 5) throw new ExportError("notWhatsApp");
  if (chat.messages.length < MIN_MESSAGES) throw new ExportError("tooShort");
  return chat;
}

function fromBundle(text: string): ParsedChat {
  try {
    const bundle = JSON.parse(text) as InstagramBundle;
    if (bundle.source === "instagram" && Array.isArray(bundle.messages)) {
      // Built by the visitor's browser: keep only well-formed messages
      const messages = bundle.messages
        .filter((m) => typeof m?.sender === "string" && Number.isFinite(m.ts) && typeof m.text === "string")
        .map((m) => ({ sender: m.sender.slice(0, 80), ts: m.ts, text: m.text.slice(0, 20_000), media: !!m.media, deleted: !!m.deleted }));
      return parseInstagramBundle({ ...bundle, messages });
    }
  } catch {}
  throw new ExportError("notWhatsApp");
}
