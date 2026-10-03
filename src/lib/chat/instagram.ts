import type { Archive } from "./archive";
import { guessName } from "./guess-name";
import { buildAliases } from "./parse";
import type { Message, ParsedChat } from "./types";

// Instagram / Messenger "Download your information" exports (JSON format).
// The zip holds one folder per conversation: …/messages/inbox/<name_id>/message_1.json (+ message_2…,
// 10 000 messages each, newest first). Message requests live in messages/message_requests/.
// The browser lists the conversations, the person picks one, and only that one is turned into a
// small "bundle" JSON that is uploaded (the zip itself can weigh gigabytes with photos and voice notes).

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
  /** What instagramBundle needs: the conversation's folder(s), "+"-joined when one person has several threads */
  id: string;
  folders: string[];
  /** The other people (the export's owner left out), or the group's name */
  title: string;
  participants: string[];
  /** Messages Rayan will read: the same count as the uploaded bundle (calls, reactions and Instagram's own lines left out) */
  messages: number;
  firstTs: number;
  lastTs: number;
  group: boolean;
  /** Came from "message requests" (never accepted) */
  request: boolean;
  /** The other account was deleted, deactivated or blocked you: Instagram replaces its name with "Instagram User" */
  unknown: boolean;
  /** For such an account: the first name the holder keeps calling them, when one clearly stands out */
  guessedName?: string;
  /** For conversations that are hard to tell apart: the latest text written by the other side */
  snippet?: { sender: string; text: string };
};

export type InstagramExport = {
  threads: InstagramThread[];
  /** The account holder (in almost every conversation), when it can be told */
  owner: string | null;
};

/** What is uploaded for an Instagram chat: already cleaned, timestamps in the person's local time */
export type InstagramBundle = {
  source: "instagram";
  title: string;
  participants: string[];
  messages: { sender: string; ts: number; text: string; media: boolean; deleted: boolean }[];
};

/** Under this Rayan doesn't have enough to write a report worth paying for (same floor as WhatsApp, checked again by loadExport) */
export const MIN_MESSAGES = 100;

const BOXES = "inbox|message_requests|filtered_threads|archived_threads|e2ee_cutover";
const THREAD_FILE = new RegExp(`(?:^|/)messages/((?:${BOXES})/[^/]+)/message_(\\d+)\\.json$`);
const THREAD_HTML = new RegExp(`(?:^|/)messages/(?:${BOXES})/[^/]+/message_\\d+\\.html$`);
const REQUEST_BOX = /^(message_requests|filtered_threads)\//;

// Instagram writes UTF-8 bytes as if they were Latin-1 ("Ã©" for "é", "ð\u009f\u0098\u0082" for 😂)
export function fixText(s: string) {
  if (!s || ![...s].every((c) => c.charCodeAt(0) < 256)) return s;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
  } catch {
    return s;
  }
}

/** The name Instagram (or Messenger) gives a deleted, deactivated or blocking account, in the export's language */
export const UNKNOWN_USER =
  /^(instagram user|utilisateur instagram|usuario de instagram|utente (di )?instagram|usuário do instagram|instagram-(nutzer(:in)?|mitglied)|facebook user|utilisateur de facebook|usuario de facebook|utente (di )?facebook|usuário do facebook|facebook-(nutzer(:in)?|mitglied))$/i;

/** Lines Instagram writes for an attachment, a shared post or a story: counted as media */
const ATTACHMENT_LINE =
  /^(.+ (sent an attachment|a envoyé une pièce jointe|ha enviado un archivo adjunto|ha inviato un allegato|enviou um anexo|hat einen anhang gesendet|shared a story|a partagé une story|sent a voice message|a envoyé un message vocal)|you sent an attachment|vous avez envoyé une pièce jointe|tu as envoyé une pièce jointe|you shared a story|vous avez partagé une story|tu as partagé une story|you sent a voice message|vous avez envoyé un message vocal)\.?$/i;

/** Instagram's own lines (calls, reactions, group changes): not something anyone wrote, left out */
const SYSTEM_LINE = new RegExp(
  "^(" +
    [
      // reactions (the reaction itself is also stored on the message it targets)
      "liked a message",
      "a aimé un message",
      "reacted .+ to (your|a) message",
      ".+ reacted .+ to (your|a) message",
      "a réagi .+ à (votre|ton|un) message",
      ".+ a réagi .+ à (votre|ton|un) message",
      // calls
      ".+ (started|a commencé|a lancé|ha iniciado|ha avviato|iniciou|hat gestartet) (an? |un |une |uma |una |ein |eine )?(audio |video |vidéo |de )?(call|chat|appel|llamada|chiamata|chamada|videochat|anruf)( audio| vidéo| video| de vídeo| de voz)?",
      "(audio call|video chat|video call|appel audio|appel vidéo) (started|ended|commencé|terminé)",
      "(you )?missed (an? )?(audio |video )?(call|chat)( from .+)?",
      "appel (audio |vidéo )?manqué.*",
      ".+ (joined|left|a rejoint|a quitté) (the |la |le )?(call|video chat|chat|appel|conversation|group|groupe)",
      // group and thread changes
      ".+ (added|removed) .+ (to|from) the group",
      ".+ a (ajouté|retiré) .+ (au|du) groupe",
      ".+ (named|renamed) the group.*",
      ".+ a (nommé|renommé) le groupe.*",
      ".+ changed the (group photo|theme|chat theme).*",
      ".+ a (modifié|changé) (la photo du groupe|le thème).*",
      ".+ set (the|your|his|her|their) (own )?nickname.*",
      ".+ a (défini|modifié) (le|son|votre) surnom.*",
      "you can now message and call each other.*",
      "vous pouvez (maintenant|désormais) (vous )?(envoyer des messages|écrire|appeler).*",
      "this message was unsent|ce message a été retiré|.+ unsent a message|.+ a retiré un message",
    ].join("|") +
    ")\\.?$",
  "i",
);

/** "neuuf.quatre started an audio call": call lines sometimes carry the caller's @username */
const CALL_BY = /^([\w.]+) (started|a commencé|a lancé) (an? |un |une )?(audio |video |vidéo )?(call|chat|appel)/i;

/** "You started an audio call", "Vous avez envoyé une pièce jointe.": always written by the account holder */
const YOU_LINE = /^(you (sent|started|shared|missed)|vous avez (envoyé|partagé)|tu as (envoyé|partagé))(\s|$)/i;

export function isInstagramExport(zip: Archive) {
  return zip.names.some((f) => THREAD_FILE.test(f) || THREAD_HTML.test(f));
}

export function isHtmlInstagramExport(zip: Archive) {
  return zip.names.some((f) => THREAD_HTML.test(f)) && !zip.names.some((f) => THREAD_FILE.test(f));
}

/** "inbox/name_123" -> its message_N.json files, message_1 (the newest) first */
function threadFiles(zip: Archive) {
  const byFolder = new Map<string, { n: number; name: string }[]>();
  for (const name of zip.names) {
    const m = THREAD_FILE.exec(name);
    if (m && !name.includes("__MACOSX")) byFolder.set(m[1], [...(byFolder.get(m[1]) ?? []), { n: Number(m[2]), name }]);
  }
  return new Map([...byFolder].map(([folder, files]) => [folder, files.sort((a, b) => a.n - b.n).map((f) => f.name)]));
}

type CleanMessage = InstagramBundle["messages"][number];

/** One raw message -> what Rayan reads, or null when it isn't something someone wrote */
function cleanMessage(m: IgMessage): (CleanMessage & { utc: number }) | null {
  if (!m.sender_name || typeof m.timestamp_ms !== "number") return null;
  // Calls ("Audio call ended", with a duration, 0 for a missed one)
  if (typeof m.call_duration === "number") return null;
  const raw = fixText(m.content ?? "").trim();
  const system = SYSTEM_LINE.test(raw);
  const attachmentLine = ATTACHMENT_LINE.test(raw);
  const attached = !!(m.photos?.length || m.videos?.length || m.audio_files?.length || m.gifs?.length || m.files?.length || m.sticker || m.share);
  if (system && !attached) return null;
  // A shared post or reel only carries its link: count it as media rather than feeding URLs to Rayan
  const text = system || attachmentLine || (m.share && raw === m.share.link) ? "" : raw;
  // No text and nothing we know: a sticker, a GIF or a reply to an expired story the export doesn't describe
  const media = attached || attachmentLine || (!text && !m.is_unsent);
  const sender = fixText(m.sender_name);
  // Timestamps are UTC: shift to the person's wall clock, like WhatsApp exports are
  const ts = m.timestamp_ms - new Date(m.timestamp_ms).getTimezoneOffset() * 60_000;
  return { sender, ts, utc: m.timestamp_ms, text, media, deleted: !!m.is_unsent };
}

type ReadThread = {
  folder: string;
  title: string;
  participants: string[];
  messages: (CleanMessage & { utc: number })[];
  /** sender name -> @username seen in their call lines */
  callers: Map<string, string>;
  /** senders of "You sent…" lines (the account holder) */
  youSenders: Map<string, number>;
};

async function readThread(zip: Archive, folder: string, files: string[]): Promise<ReadThread> {
  const parts = await Promise.all(files.map(async (f) => JSON.parse(await zip.text(f)) as IgThreadFile));
  const callers = new Map<string, string>();
  const youSenders = new Map<string, number>();
  const messages: ReadThread["messages"] = [];
  // Files and messages are newest first: walk them backwards so equal timestamps keep their order
  for (const part of [...parts].reverse()) {
    for (const m of [...(part.messages ?? [])].reverse()) {
      if (m.sender_name && m.content) {
        const content = fixText(m.content);
        const handle = CALL_BY.exec(content)?.[1];
        if (handle && handle.toLowerCase() !== "you") callers.set(fixText(m.sender_name), handle);
        if (YOU_LINE.test(content)) youSenders.set(fixText(m.sender_name), (youSenders.get(fixText(m.sender_name)) ?? 0) + 1);
      }
      const c = cleanMessage(m);
      if (c) messages.push(c);
    }
  }
  return {
    folder,
    title: fixText(parts[0]?.title ?? ""),
    participants: [...new Set((parts[0]?.participants ?? []).map((p) => fixText(p.name)))],
    messages,
    callers,
    youSenders,
  };
}

/** The account holder: in (almost) every conversation, and the sender of Instagram's "You sent…" lines */
function findOwner(threads: { participants: string[] }[], youSenders: Map<string, number>) {
  const seen = new Map<string, number>();
  for (const t of threads) for (const p of t.participants) if (!UNKNOWN_USER.test(p)) seen.set(p, (seen.get(p) ?? 0) + 1);
  const [first, second] = [...seen].sort((a, b) => b[1] - a[1]);
  if (first && first[1] >= 2 && first[1] > (second?.[1] ?? 0) && first[1] >= threads.length / 2) return first[0];
  const [you, other] = [...youSenders].sort((a, b) => b[1] - a[1]);
  if (you && !UNKNOWN_USER.test(you[0]) && you[1] > (other?.[1] ?? 0)) return you[0];
  return null;
}

async function readAll(zip: Archive) {
  const read = await Promise.all([...threadFiles(zip)].map(([folder, files]) => readThread(zip, folder, files)));
  const youSenders = new Map<string, number>();
  for (const t of read) for (const [name, n] of t.youSenders) youSenders.set(name, (youSenders.get(name) ?? 0) + n);
  return { read, owner: findOwner(read, youSenders) };
}

/** Threads of the same person (a second 1:1 thread with the same name: re-created or end-to-end encrypted) */
function mergeKey(t: ReadThread, owner: string | null) {
  const others = t.participants.filter((p) => p !== owner);
  // Groups with the same members can be different groups; "Instagram User" can be anyone
  if (others.length !== 1 || t.participants.length > 2 || UNKNOWN_USER.test(others[0])) return null;
  return [...t.participants].sort().join("\u0000");
}

const snippetOf = (text: string) => (text.length > 90 ? `${text.slice(0, 88).trimEnd()}…` : text);

/**
 * Conversations worth reading in the export, most active first. `all` also returns message
 * requests and conversations under MIN_MESSAGES (for tests and diagnostics; the site never shows them).
 */
export async function listInstagramThreads(zip: Archive, opts: { all?: boolean } = {}): Promise<InstagramExport> {
  const { read, owner } = await readAll(zip);

  const groups = new Map<string, ReadThread[]>();
  for (const t of read) {
    const key = mergeKey(t, owner) ?? `\u0001${t.folder}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }

  const threads = [...groups.values()].map((parts): InstagramThread => {
    parts.sort((a, b) => a.folder.localeCompare(b.folder));
    const t = parts[0];
    const messages = mergeMessages(parts);
    const others = t.participants.filter((p) => p !== owner);
    const group = t.participants.length > 2;
    // Only matters when nobody else names the conversation (in a group the other members do)
    const unknown = others.length > 0 && others.every((p) => UNKNOWN_USER.test(p));
    // A group keeps its name; otherwise the other people (Instagram titles a 1:1 thread after the other person)
    const named = group && t.title && !t.participants.includes(t.title) && t.title !== t.participants.join(", ");
    let title = named ? t.title : (group || owner ? others.join(", ") : t.title) || t.title || t.participants.join(", ");
    // Deleted accounts sometimes leave their @username in call lines
    const handle = unknown && others.length === 1 ? parts.map((p) => p.callers.get(others[0])).find(Boolean) : undefined;
    if (handle) title = `${title} (@${handle})`;
    // Otherwise: the first name the holder keeps calling them ("salut Sarah", "merci Sarah")
    const guessedName =
      unknown && !group && owner && !handle
        ? (guessName(messages.filter((m) => m.sender === owner).map((m) => m.text), [owner]) ?? undefined)
        : undefined;
    if (guessedName) title = `${guessedName} ?`;
    const fromOthers = messages.filter((m) => m.text && m.sender !== owner);
    const last = fromOthers.at(-1) ?? messages.filter((m) => m.text).at(-1);
    return {
      id: parts.map((p) => p.folder).join("+"),
      folders: parts.map((p) => p.folder),
      title,
      participants: t.participants,
      messages: messages.length,
      firstTs: messages[0]?.utc ?? 0,
      lastTs: messages.at(-1)?.utc ?? 0,
      group,
      request: parts.every((p) => REQUEST_BOX.test(p.folder)),
      unknown,
      guessedName,
      snippet: last ? { sender: last.sender, text: snippetOf(last.text.replace(/\s+/g, " ")) } : undefined,
    };
  });

  // Message requests (never accepted) and conversations too short to analyse aren't offered
  const offered = opts.all ? threads : threads.filter((t) => !t.request && t.messages >= MIN_MESSAGES);
  // Stable order: most messages first, then most recent, then by name
  offered.sort((a, b) => b.messages - a.messages || b.lastTs - a.lastTs || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  return { threads: offered, owner };
}

/** Messages of one or several threads of the same conversation, oldest first, without duplicates */
function mergeMessages(parts: ReadThread[]) {
  // Files are newest first, but never trust that blindly: the first and last messages are shown before paying
  if (parts.length === 1) return [...parts[0].messages].sort((a, b) => a.utc - b.utc);
  const seen = new Set<string>();
  const all = parts.flatMap((p) => p.messages).filter((m) => {
    const key = `${m.utc}\u0000${m.sender}\u0000${m.text}\u0000${m.media}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return all.sort((a, b) => a.utc - b.utc);
}

/** Turns one conversation into the bundle that gets uploaded (runs in the browser) */
export async function instagramBundle(
  zip: Archive,
  thread: string | Pick<InstagramThread, "folders" | "title" | "guessedName">,
): Promise<InstagramBundle> {
  const all = threadFiles(zip);
  const wanted = typeof thread === "string" ? thread.split("+") : thread.folders;
  // Also accepts a bare folder name ("name_123") for convenience
  const folders = wanted.map((w) => (all.has(w) ? w : [...all.keys()].find((k) => k.endsWith(`/${w}`))));
  if (!folders.length || folders.some((f) => !f)) throw new Error("thread not found");
  const parts = await Promise.all(folders.map((f) => readThread(zip, f!, all.get(f!)!)));
  // A hidden account gets the guessed first name (the person can still correct it in the names step)
  const guessed = typeof thread === "string" ? undefined : thread.guessedName;
  const rename = (name: string) => (guessed && UNKNOWN_USER.test(name) ? guessed : name);
  const messages = mergeMessages(parts).map(({ sender, ts, text, media, deleted }) => ({ sender: rename(sender), ts, text, media, deleted }));
  const title = typeof thread === "string" ? parts[0].title : thread.title;
  return { source: "instagram", title, participants: parts[0].participants.map(rename), messages };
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

/** The alias the export's owner got in a parsed chat, to pre-select them in "who are you" */
export function ownerAlias(chat: ParsedChat, owner: string | null) {
  if (!owner) return null;
  const name = owner.replace(/^~\s*/, "").trim();
  return Object.entries(chat.participants).find(([, display]) => display === name)?.[0] ?? null;
}
