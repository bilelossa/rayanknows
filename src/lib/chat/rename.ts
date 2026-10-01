import type { ParsedChat } from "./types";

/** Cleans a display name typed by the user: trims, drops emojis and odd symbols, caps the length */
export function cleanName(raw: string) {
  return raw
    .replace(/\p{Extended_Pictographic}|️|‍/gu, "")
    .replace(/[^\p{L}\p{N}'’ .-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 30);
}

/**
 * Renames participants everywhere (aliases in messages and the participants map).
 * `names` maps the current alias to the name the user wants. Runs identically in the
 * browser (for the wizard) and on the server (on the uploaded file).
 */
export function renameParticipants(chat: ParsedChat, names: Record<string, string>): { chat: ParsedChat; aliasMap: Record<string, string> } {
  const aliasMap: Record<string, string> = {};
  const used = new Set<string>();
  for (const alias of Object.keys(chat.participants)) {
    const wanted = cleanName(names[alias] ?? "") || alias;
    let next = wanted;
    for (let i = 2; used.has(next); i++) next = `${wanted} ${i}`;
    used.add(next);
    aliasMap[alias] = next;
  }
  // The name the user confirmed becomes both the alias and the displayed name
  const participants = Object.fromEntries(Object.keys(chat.participants).map((alias) => [aliasMap[alias], aliasMap[alias]]));
  return {
    chat: { ...chat, participants, messages: chat.messages.map((m) => ({ ...m, sender: aliasMap[m.sender] ?? m.sender })) },
    aliasMap,
  };
}

/** Pre-filled name in the rename step: "Yanis Benali" → "Yanis", "Ma chérie 💖" → "Ma chérie" */
export function suggestedName(alias: string, display: string) {
  const clean = cleanName(display) || alias;
  const words = clean.split(" ");
  // "Firstname Lastname": the first name is enough (and it's what the parser already uses as alias)
  if (words.length >= 2 && words[0] === alias && /^\p{Lu}/u.test(words[1])) return alias;
  return clean;
}
