import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import type { ParsedChat } from "./types";

// Chats are stored gzipped (~5-10x smaller in storage), at the same paths as before (`<id>.json`).
// Reading accepts both: files written before compression are plain JSON.

export const PACKED_TYPE = "application/gzip";

export function packChat(chat: ParsedChat): Buffer {
  return gzipSync(JSON.stringify(chat), { level: 9 });
}

export async function unpackChat(blob: Blob): Promise<ParsedChat> {
  const bytes = Buffer.from(await blob.arrayBuffer());
  const gzipped = bytes[0] === 0x1f && bytes[1] === 0x8b;
  return JSON.parse((gzipped ? gunzipSync(bytes) : bytes).toString("utf8"));
}
