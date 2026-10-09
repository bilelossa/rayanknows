import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { packChat, unpackChat } from "./packed";
import { parseWhatsAppExport } from "./parse";

const chat = parseWhatsAppExport("[12/03/2024 22:14:01] Sarah: t'es où ? 😅\n[12/03/2024 22:20:11] Yanis: chez moi pk\n");

describe("packed chats", () => {
  it("round-trips exactly and is smaller", async () => {
    const packed = packChat(chat);
    expect(packed[0]).toBe(0x1f);
    expect(await unpackChat(new Blob([new Uint8Array(packed)]))).toEqual(chat);
    const big = { ...chat, messages: Array.from({ length: 2000 }, (_, i) => ({ ...chat.messages[i % chat.messages.length], ts: i })) };
    expect(packChat(big).length).toBeLessThan(JSON.stringify(big).length / 5);
  });
  it("still reads files stored before compression", async () => {
    expect(await unpackChat(new Blob([JSON.stringify(chat)]))).toEqual(chat);
  });
});
