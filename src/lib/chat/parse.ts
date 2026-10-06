import type { Message, ParsedChat } from "./types";

// Invisible marks WhatsApp sprinkles into exports (LRM, RLM, narrow no-break space…)
const INVISIBLE = /[‎‏‪-‮⁦-⁩﻿]/g;

// Matches the header of a new message, iOS and Android, all common locales:
//   [12/03/2023, 21:45:12] Marie: …        (iOS)
//   [3/12/23, 9:45:12 PM] Marie: …         (iOS, US)
//   12/03/2023 21:45 - Marie: …            (Android)
//   3/12/23, 9:45 PM - Marie: …            (Android, US)
//   12.03.23, 21:45 - Marie: …             (Android, DE)
//   2023-03-12 21:45 - Marie: …            (ISO)
//   15.03.2024 21:45 - Ayşe: …             (Android, TR)
//   [15.03.2024 21:45:12] Ayşe: …          (iOS, TR)
//   15.03.2024 09:45 ÖS - Ayşe: …          (TR, 12-hour: ÖÖ = AM, ÖS = PM)
const HEADER =
  /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?|(?:ÖÖ|ÖS|öö|ös)(?![\wçğıöşüÇĞİÖŞÜ]))?\]?\s*(?:[-–]\s*)?(.*)$/;

const MEDIA_WRAPPED = /^<[^>]{3,80}>$/; // <Media omitted>, <Médias omis>, <Multimedia omitido>, <attached: …jpg>…
// Placeholders of iOS exports, per locale: "image omitted", "imagen omitida", "immagine omessa",
// "imagem ocultada", "áudio ocultado", "figurinha omitida", "Bild weggelassen", "görüntü dahil edilmedi"…
// Turkish: /iu does not fold İ↔i or I↔ı, hence the [ıI] / [İi] classes.
const MEDIA_NOUN =
  "image|video|vidéo|vídeo|audio|áudio|sticker|figurinha|autocollant|gif|document|documento|dokument|photo|foto|imagen|imagem|immagine|bild|carte de contact|contact card|tarjeta de contacto|scheda contatto|cartão de contato|kontaktkarte" +
  "|görüntü|resim|fotoğraf|ses|sesli mesaj|çıkartma|belge|k[İi]ş[İi] kart[ıI]|kartvizit";
const OMITTED =
  "omitted|omis|omise|absente?|omitid[oa]|ocultad[oa]|oculta|omess[oa]|weggelassen|ausgelassen|ausgeschlossen" +
  "|dah[İi]l ed[İi]lmed[İi]|atland[ıI]|eklenmed[İi]";
// (?![\p{L}\p{N}]) rather than \b: \b is ASCII-only and fails after "görüntü"
const MEDIA_IOS = new RegExp(`^(?:${MEDIA_NOUN})(?![\\p{L}\\p{N}]).{0,40}?(?:${OMITTED})$`, "iu");
const DOC_IOS = new RegExp(`\\.(?:pdf|docx?|xlsx?|pptx?|zip|jpg|jpeg|png|heic|mp4|mov|opus|webp|vcf)\\b.{0,60}(?:${OMITTED})$`, "iu");
// iOS media sent with a caption: "lasagne de fou image omitted"
const MEDIA_CAPTIONED = new RegExp(`\\s*(?<!\\p{L})(?:${MEDIA_NOUN})\\s+(?:${OMITTED})$`, "iu");
// Android exports with media: "IMG-20240315-WA0001.jpg (file attached)", localized
const ATTACHED = /^\S+\.\w{2,5} \((?:file attached|fichier joint|archivo adjunto|file allegato|arquivo anexado|ficheiro anexado|Datei angehängt|dosya ekli|dosya eklendi)\)$/i;
const DELETED =
  /^(this message was deleted|you deleted this message|ce message a été supprimé|vous avez supprimé ce message|se eliminó este mensaje|eliminaste este mensaje|mensagem apagada|(?:esta|essa) mensagem foi (?:apagada|eliminada)|você apagou esta mensagem|apagou esta mensagem|questo messaggio è stato eliminato|hai eliminato questo messaggio|diese nachricht wurde gelöscht|du hast diese nachricht gelöscht|bu mesaj s[İi]l[İi]nd[İi]|bu mesaj[ıI] s[İi]ld[İi]n(?:[İi]z)?)\.?$/i;
// "<This message was edited>", "<Se editó este mensaje.>", "<Mensagem editada>", "<Questo messaggio è stato modificato>",
// "<Bu mesaj düzenlendi>"…
const EDITED_SUFFIX = /\s*<[^>]*(edit|modifi|bearbeitet|düzenlen)[^>]*>\s*$/i;
// System lines are normally recognised by their shape (no "Name: " on Android, an LRM after "Name: " on iOS).
// Safety net for the unambiguous Turkish ones when the LRM got stripped (copy-pasted or re-saved exports),
// so they don't become messages or turn the contact/group name into a participant.
const SYSTEM_TEXT = new RegExp(
  [
    "^mesajlar ve aramalar uçtan uca şifrel[İi]d[İi]r",
    "^cevaps[ıI]z (?:grup )?(?:sesl[İi]|görüntülü) arama",
    "^bu k[İi]ş[İi]y[İi] engelled[İi]n[İi]z",
    "^bu k[İi]ş[İi]n[İi]n engel[İi]n[İi] kald[ıI]rd[ıI]n[ıI]z",
    "güvenl[İi]k kodunuz değ[İi]şt[İi]",
  ].join("|"),
  "iu",
);
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;

type RawMessage = {
  parts: [number, number, number];
  hour: number;
  minute: number;
  second: number;
  ampm: string | undefined;
  sender: string | null;
  text: string;
  /** iOS prefixes system lines (and media placeholders) with an LRM right after "Name: " */
  lrm: boolean;
};

export function parseWhatsAppExport(raw: string): ParsedChat {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const rawMessages: RawMessage[] = [];
  let skippedLines = 0;

  for (const original of lines) {
    const line = original.replace(INVISIBLE, "").replace(/ | /g, " ");
    const m = HEADER.exec(line);
    if (m && isPlausibleDate(+m[1], +m[2], +m[3])) {
      const rest = m[8];
      const colon = rest.indexOf(": ");
      // A header without "Name: " is a system line (encryption notice, someone joined…)
      const sender = colon > 0 && colon < 60 ? rest.slice(0, colon).trim() : null;
      const text = sender ? rest.slice(colon + 2) : rest;
      rawMessages.push({
        parts: [+m[1], +m[2], +m[3]],
        hour: +m[4],
        minute: +m[5],
        second: m[6] ? +m[6] : 0,
        ampm: m[7],
        sender,
        text,
        lrm: sender !== null && original.includes(": \u200e"),
      });
    } else if (rawMessages.length > 0) {
      // Continuation of a multi-line message
      rawMessages[rawMessages.length - 1].text += "\n" + line;
    } else if (line.trim()) {
      skippedLines++;
    }
  }

  const dateOrder = detectDateOrder(rawMessages);
  const aliases = buildAliases(rawMessages.filter((r) => (!r.lrm || isPlaceholder(r.text)) && !SYSTEM_TEXT.test(r.text.trim())));
  const messages: Message[] = [];

  for (const r of rawMessages) {
    if (!r.sender) continue;
    const ts = toTimestamp(r, dateOrder);
    if (Number.isNaN(ts)) continue;
    let text = r.text.replace(EDITED_SUFFIX, "").trim();
    let media = isMediaPlaceholder(text);
    const deleted = DELETED.test(text);
    if (!media && MEDIA_CAPTIONED.test(text)) {
      text = text.replace(MEDIA_CAPTIONED, "").trim();
      media = true;
    }
    // iOS system lines ("X added Y", encryption notice) come attributed to the group name
    if (r.lrm && !media && !deleted) continue;
    if (SYSTEM_TEXT.test(text)) continue;
    if (deleted || (media && isMediaPlaceholder(text))) text = "";
    messages.push({
      ts,
      sender: aliases.byName.get(r.sender)!,
      text: text.replace(PHONE, "[numéro]"),
      media,
      deleted,
    });
  }

  messages.sort((a, b) => a.ts - b.ts);
  return { messages, participants: aliases.participants, dateOrder, skippedLines };
}

function isMediaPlaceholder(text: string) {
  // "null" is how Android exports view-once media
  return MEDIA_WRAPPED.test(text) || MEDIA_IOS.test(text) || DOC_IOS.test(text) || ATTACHED.test(text) || text === "null";
}

function isPlaceholder(text: string) {
  const t = text.trim();
  return isMediaPlaceholder(t) || DELETED.test(t);
}

function isPlausibleDate(a: number, b: number, c: number) {
  if (a > 999) return b >= 1 && b <= 12 && c >= 1 && c <= 31;
  return a >= 1 && a <= 31 && b >= 1 && b <= 31 && (c < 100 || (c > 1990 && c < 2100));
}

function detectDateOrder(msgs: RawMessage[]): ParsedChat["dateOrder"] {
  if (msgs.length && msgs[0].parts[0] > 999) return "YMD";
  let firstOver12 = false;
  let secondOver12 = false;
  for (const m of msgs) {
    if (m.parts[0] > 12) firstOver12 = true;
    if (m.parts[1] > 12) secondOver12 = true;
  }
  if (firstOver12 && !secondOver12) return "DMY";
  if (secondOver12 && !firstOver12) return "MDY";
  // Ambiguous (all days ≤ 12): AM/PM exports are almost always US-style
  return msgs.some((m) => m.ampm && /[ap]/i.test(m.ampm)) ? "MDY" : "DMY";
}

function toTimestamp(r: RawMessage, order: ParsedChat["dateOrder"]) {
  const [a, b, c] = r.parts;
  let day: number, month: number, year: number;
  if (order === "YMD") [year, month, day] = [a, b, c];
  else if (order === "MDY") [month, day, year] = [a, b, c];
  else [day, month, year] = [a, b, c];
  if (year < 100) year += 2000;
  let hour = r.hour;
  if (r.ampm) {
    const pm = /p|ös/i.test(r.ampm);
    if (pm && hour < 12) hour += 12;
    if (!pm && hour === 12) hour = 0;
  }
  // Chat times are local wall-clock; we treat them as UTC so stats stay in the chat's own timezone.
  return Date.UTC(year, month - 1, day, hour, r.minute, r.second);
}

/** Short, unique aliases for the people in a chat (shared by the WhatsApp and Instagram readers) */
export function buildAliases(msgs: { sender: string | null }[]) {
  const counts = new Map<string, number>();
  for (const m of msgs) if (m.sender) counts.set(m.sender, (counts.get(m.sender) ?? 0) + 1);

  const byName = new Map<string, string>();
  const participants: Record<string, string> = {};
  const used = new Set<string>();
  let phoneIndex = 0;

  // iOS prefixes contacts that aren't in the phone's address book with "~ "
  const clean = (name: string) => name.replace(/^~\s*/, "").trim();
  const words = (name: string) => clean(name).split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}'-]/gu, "")).filter(Boolean);
  const firstCounts = new Map<string, number>();
  for (const name of counts.keys()) {
    const first = words(name)[0];
    if (first) firstCounts.set(first, (firstCounts.get(first) ?? 0) + 1);
  }

  // Most active first so the main people get the clean aliases
  for (const name of [...counts.keys()].sort((x, y) => counts.get(y)! - counts.get(x)!)) {
    let alias: string;
    if (/^[+\d\s().-]+$/.test(clean(name))) {
      alias = `P${++phoneIndex}`;
    } else {
      const w = words(name);
      // "Tata Samira" and "Tata Fatima" stay distinct instead of Tata / Tata2
      const base = (firstCounts.get(w[0]) ?? 0) > 1 && w.length > 1 ? `${w[0]} ${w[1]}` : (w[0] ?? clean(name));
      alias = base;
      for (let i = 2; used.has(alias); i++) alias = `${base}${i}`;
    }
    used.add(alias);
    byName.set(name, alias);
    participants[alias] = /^[+\d\s().-]+$/.test(clean(name)) ? alias : clean(name);
  }
  return { byName, participants };
}
