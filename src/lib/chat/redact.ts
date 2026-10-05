import type { ParsedChat } from "./types";

// What the AI reads never needs links, codes or account details to understand a relationship, and they
// are what makes Anthropic's cybersecurity filter decline a chat by mistake (links, one-time codes,
// passwords, card numbers…). They are swapped for neutral markers in what is sent to the models only:
// the stored chat is untouched.

const RULES: [RegExp, string][] = [
  // Code blocks and inline code
  [/```[\s\S]*?```/g, "[code]"],
  [/`[^`\n]{3,}`/g, "[code]"],
  // Links (with or without scheme) and email addresses
  [/\b(?:https?:\/\/|www\.)\S+/gi, "[lien]"],
  [/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "[e-mail]"],
  [/\b[\w-]+\.(?:com|fr|net|org|io|app|be|ch|ca|co|me|gg|tv|ly|link|xyz|info|shop|store)(?:\/\S*)?\b/gi, "[lien]"],
  // Crypto wallets
  [/\b0x[a-fA-F0-9]{30,}\b/g, "[code]"],
  [/\b(?:bc1|[13])[a-km-zA-HJ-NP-Z1-9]{25,62}\b/g, "[code]"],
  // IBAN
  [/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\b/g, "[code]"],
];

/** Long numbers (cards, one-time codes, tracking, orders): 6+ digits, spaces or dashes between groups. Not year ranges. */
const LONG_NUMBER = /\b\d(?:[ -]?\d){5,}\b/g;
const YEARS = /^(?:19|20)\d\d[ -](?:19|20)\d\d$/;
/** Password-like tokens: one word of 10+ characters mixing letters and digits. Not times like 18h30-19h45. */
const TOKEN = /(?<![\p{L}\p{N}[])(?=[^\s]*\p{L})(?=[^\s]*\d)[^\s\]]{10,}(?![\p{L}\p{N}])/gu;
const TIMES = /^[\d\sh:/-]+$|^\d{1,2}h\d{0,2}/i;

export function redactText(text: string) {
  let out = text;
  for (const [re, marker] of RULES) out = out.replace(re, marker);
  out = out.replace(LONG_NUMBER, (m) => (YEARS.test(m) ? m : "[code]"));
  return out.replace(TOKEN, (m) => (TIMES.test(m) ? m : "[code]"));
}

/** A copy of the chat for the AI, without links, codes or account details */
export function redactChat(chat: ParsedChat): ParsedChat {
  return { ...chat, messages: chat.messages.map((m) => (m.text ? { ...m, text: redactText(m.text) } : m)) };
}
