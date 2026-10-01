import JSZip from "jszip";
import { parseWhatsAppExport } from "./parse";
import type { ParsedChat } from "./types";

export const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;

/** Accepts a WhatsApp export as .txt or .zip (iOS exports are zipped, even "without media") */
export async function loadExport(bytes: Uint8Array): Promise<ParsedChat> {
  let text: string;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const zip = await JSZip.loadAsync(bytes);
    const txt = Object.values(zip.files)
      .filter((f) => !f.dir && f.name.toLowerCase().endsWith(".txt") && !f.name.startsWith("__MACOSX"))
      // iOS names it _chat.txt; Android "WhatsApp Chat with X.txt"
      .sort((a, b) => Number(b.name.endsWith("_chat.txt")) - Number(a.name.endsWith("_chat.txt")));
    if (!txt.length) throw new Error("Aucun fichier .txt dans ce zip. Exporte la discussion « sans médias ».");
    text = await txt[0].async("string");
  } else {
    text = new TextDecoder("utf-8").decode(bytes);
  }

  const chat = parseWhatsAppExport(text);
  if (chat.messages.length < 20) {
    throw new Error("Ce fichier ne ressemble pas à un export WhatsApp (ou la conversation est trop courte).");
  }
  return chat;
}
