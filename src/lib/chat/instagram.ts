import type { Archive } from "./archive";
import { buildAliases } from "./parse";
import type { Message, ParsedChat } from "./types";

// Instagram / Messenger "Download your information" exports (JSON format).
// The zip holds one folder per conversation: …/messages/inbox/<name_id>/message_1.json (+ message_2…).
// The browser lists the conversations, the person picks one, and only that one is turned into a
// small "bundle" JSON that is uploaded (the zip itself can weigh hundreds of MB with photos).

type IgMessage = {
  sender_name?: string;
  timestamp_ms?: number;
  content?: string;
  photos?: unknown[];
  videos?: unknown[];
  audio_files?: unknown[];
  gifs?: unknown[];
  files?: unknown[];
  sticker?: unknown;
  share?: { link?: string; share_text?: string };
  is_unsent?: boolean;
  call_duration?: number;
};
type IgThreadFile = { participants?: { name: string }[]; messages?: IgMessage[]; title?: string };

export type InstagramThread = {
  folder: string;
  title: string;
  participants: string[];
  messages: number;
  lastTs: number;
};

/** What is uploaded for an Instagram chat: already cleaned, timestamps in the person's local time */
export type InstagramBundle = {
  source: "instagram";
  title: string;
  participants: string[];
  messages: { sender: string; ts: number; text: string; media: boolean; deleted: boolean }[];
};

const THREAD_FILE = /(?:^|\/)messages\/inbox\/([^/]+)\/message_\d+\.json$/;
const THREAD_HTML = /(?:^|\/)messages\/inbox\/[^/]+\/message_\d+\.html$/;

// Instagram writes UTF-8 bytes as if they were Latin-1 ("Ã©" for "é", "ð\u009f\u0098\u0082" for 😂)
export function fixText(s: string) {
  if (!s || ![...s].every((c) => c.charCodeAt(0) < 256)) return s;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
  } catch {
    return s;
  }
}

/** Instagram's automatic lines for things we already count as media or ignore */
const AUTO_LINE =
  /^(.+ (sent an attachment|a envoyé une pièce jointe|ha enviado un archivo adjunto|ha inviato un allegato|enviou um anexo|hat einen anhang gesendet)\.?|you sent an attachment\.?|liked a message|a aimé un message|reacted .+ to your message|a réagi .+ à (votre|ton) message|.+ (started|a commencé|a lancé|ha iniciado|ha avviato|iniciou|hat gestartet) (an? |un |une |uma |una |ein |eine )?(audio |video |vidéo |de )?(call|chat|appel|llamada|chiamata|chamada|videochat|anruf)( vidéo| video| de vídeo| de voz)?\.?|.+ (joined|left|a rejoint|a quitté) (the |la )?(call|chat|appel|conversation|group|groupe)\.?)$/i;

export function isInstagramExport(zip: Archive) {
  return zip.names.some((f) => THREAD_FILE.test(f) || THREAD_HTML.test(f));
}

export function isHtmlInstagramExport(zip: Archive) {
  return zip.names.some((f) => THREAD_HTML.test(f)) && !zip.names.some((f) => THREAD_FILE.test(f));
}

function threadFiles(zip: Archive) {
  const byFolder = new Map<string, string[]>();
  for (const name of zip.names) {
    const m = THREAD_FILE.exec(name);
    if (m) byFolder.set(m[1], [...(byFolder.get(m[1]) ?? []), name]);
  }
  return byFolder;
}

async function readThread(zip: Archive, files: string[]) {
  const parts = await Promise.all(files.map(async (f) => JSON.parse(await zip.text(f)) as IgThreadFile));
  return {
    title: fixText(parts[0]?.title ?? ""),
    participants: (parts[0]?.participants ?? []).map((p) => fixText(p.name)),
    messages: parts.flatMap((p) => p.messages ?? []),
  };
}

/** Conversations in the export, most active first */
export async function listInstagramThreads(zip: Archive): Promise<InstagramThread[]> {
  const threads = await Promise.all(
    [...threadFiles(zip)].map(async ([folder, files]) => {
      const t = await readThread(zip, files);
      const real = t.messages.filter((m) => m.sender_name);
      return {
        folder,
        title: t.title || t.participants.join(", "),
        participants: t.participants,
        messages: real.length,
        lastTs: Math.max(0, ...real.map((m) => m.timestamp_ms ?? 0)),
      };
    }),
  );
  // Under 20 messages there is nothing to analyse (same floor as WhatsApp exports)
  return threads.filter((t) => t.messages >= 20).sort((a, b) => b.messages - a.messages);
}

/** Turns one conversation into the bundle that gets uploaded (runs in the browser) */
export async function instagramBundle(zip: Archive, folder: string): Promise<InstagramBundle> {
  const files = threadFiles(zip).get(folder);
  if (!files) throw new Error("thread not found");
  const t = await readThread(zip, files);
  const messages = t.messages
    .filter((m) => m.sender_name && m.timestamp_ms && !m.call_duration)
    .map((m) => {
      const text = fixText(m.content ?? "").trim();
      const auto = AUTO_LINE.test(text);
      // A shared post or reel only carries its link: count it as media rather than feeding URLs to Rayan
      const sharedOnly = !!m.share && (!text || text === m.share.link || AUTO_LINE.test(text));
      const media = !!(m.photos?.length || m.videos?.length || m.audio_files?.length || m.gifs?.length || m.files?.length || m.sticker || sharedOnly || (auto && /attach|pièce|adjunto|allegato|anexo|anhang/i.test(text)));
      // Timestamps are UTC: shift to the person's wall clock, like WhatsApp exports are
      const ts = m.timestamp_ms! - new Date(m.timestamp_ms!).getTimezoneOffset() * 60_000;
      return { sender: fixText(m.sender_name!), ts, text: auto || sharedOnly ? "" : text, media, deleted: !!m.is_unsent };
    })
    .filter((m) => m.text || m.media || m.deleted)
    .sort((a, b) => a.ts - b.ts);
  return { source: "instagram", title: t.title, participants: t.participants, messages };
}

/** Bundle -> the same ParsedChat as a WhatsApp export (runs in the browser and on the server) */
export function parseInstagramBundle(bundle: InstagramBundle): ParsedChat {
  const aliases = buildAliases(bundle.messages);
  const messages: Message[] = bundle.messages.map((m) => ({
    ts: m.ts,
    sender: aliases.byName.get(m.sender) ?? m.sender,
    text: m.text,
    media: m.media,
    deleted: m.deleted,
  }));
  return { messages, participants: aliases.participants, dateOrder: "DMY", skippedLines: 0, source: "instagram" };
}
