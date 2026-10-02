import JSZip from "jszip";
import { isHtmlInstagramExport, isInstagramExport, listInstagramThreads, parseInstagramBundle, type InstagramBundle, type InstagramThread } from "./instagram";
import { parseWhatsAppExport } from "./parse";
import type { ParsedChat } from "./types";

export const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;

/** `message` is a key of the translated errors (messages.errors) */
export class ExportError extends Error {
  constructor(public code: "noTxtInZip" | "notWhatsApp" | "htmlExport" | "noConversation") {
    super(code);
  }
}

/** What the person dropped: one chat (WhatsApp, or an Instagram conversation already picked), or an Instagram export to pick from */
export type Upload = { kind: "chat"; chat: ParsedChat } | { kind: "instagram"; zip: JSZip; threads: InstagramThread[] };

const isZip = (bytes: Uint8Array) => bytes[0] === 0x50 && bytes[1] === 0x4b;

/** Browser side: reads any supported file */
export async function readUpload(bytes: Uint8Array): Promise<Upload> {
  if (isZip(bytes)) {
    const zip = await JSZip.loadAsync(bytes);
    if (isHtmlInstagramExport(zip)) throw new ExportError("htmlExport");
    if (isInstagramExport(zip)) {
      const threads = await listInstagramThreads(zip);
      if (!threads.length) throw new ExportError("noConversation");
      return { kind: "instagram", zip, threads };
    }
  }
  return { kind: "chat", chat: await loadExport(bytes) };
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
  if (chat.messages.length < 20) {
    throw new ExportError("notWhatsApp");
  }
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
