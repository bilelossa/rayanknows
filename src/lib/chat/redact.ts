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
/** PIN and SMS codes: 4-5 digits on their own. Not years, nor amounts or quantities (followed by a currency or unit). */
const SHORT_CODE = /(?<![\d.,:/€$£-])\b\d{4,5}\b(?![.,:/]\d)(?!\s*(?:€|\$|£|e\b|eur|euros?|balles|k\b|km|m\b|kg|g\b|abonn|vues|followers|likes|messages?|pas\b|calories|kcal|fr|chf|dh|dzd|da\b))/gi;
const YEAR = /^(?:19[5-9]\d|20[0-3]\d)$/;
/** The value given right after a password or code word: "mdp : soleil", "le code c'est 1234" */
const SECRET = /\b(mdp|mot de passe|password|passcode|pwd|code pin|code wifi|code de la porte|digicode|identifiant|login)(\s*(?:[:=]|c'?est|est|du \w+ c'?est)?\s*)([^\s,.;!?]+)/gi;

export function redactText(text: string) {
  let out = text;
  for (const [re, marker] of RULES) out = out.replace(re, marker);
  out = out.replace(LONG_NUMBER, (m) => (YEARS.test(m) ? m : "[code]"));
  out = out.replace(SECRET, (_, word, sep) => `${word}${sep}[code]`);
  out = out.replace(SHORT_CODE, (m) => (YEAR.test(m) ? m : "[code]"));
  return out.replace(TOKEN, (m) => (TIMES.test(m) ? m : "[code]"));
}

/** A copy of the chat for the AI, without links, codes or account details */
export function redactChat(chat: ParsedChat): ParsedChat {
  return { ...chat, messages: chat.messages.map((m) => (m.text ? { ...m, text: redactText(m.text) } : m)) };
}
