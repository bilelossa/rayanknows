import JSZip from "jszip";
import { parseWhatsAppExport } from "./parse";
import type { ParsedChat } from "./types";

export const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;

/** `message` is a key of the translated errors (messages.errors) */
export class ExportError extends Error {
  constructor(public code: "noTxtInZip" | "notWhatsApp") {
    super(code);
  }
}

/** Accepts a WhatsApp export as .txt or .zip (iOS exports are zipped, even "without media") */
export async function loadExport(bytes: Uint8Array): Promise<ParsedChat> {
  let text: string;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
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

  const chat = parseWhatsAppExport(text);
  if (chat.messages.length < 20) {
    throw new ExportError("notWhatsApp");
  }
  return chat;
}
