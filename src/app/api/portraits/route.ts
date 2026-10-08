import { ipHash, uploadAllowed } from "@/lib/abuse";
import { visitorSource } from "@/lib/source-server";
import { ExportError, loadExport, MAX_UPLOAD_BYTES } from "@/lib/chat/load";
import { computeStats } from "@/lib/chat/stats";
import { OFFERED_REPORT_LANGS, type ParsedChat, type ReportLang } from "@/lib/chat/types";
import { createPortrait, renameUploader } from "@/lib/portrait/store";
import { MAX_CHATS, MIN_CHATS, RELATIONS, type PortraitChat, type Relation } from "@/lib/portrait/types";
import { ensureSession } from "@/lib/session";
import { db, getRecord, loadChat } from "@/lib/store";
import { visitor } from "@/lib/visitor";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const maxDuration = 60;

type ChatMeta = { relation: Relation; label: string; me: string; fromChatId?: string; upload?: string };

// Creates a portrait from 2 to 5 conversations, described in "meta": each one is a file the browser put
// in storage first ("upload", see ./uploads: requests can't carry several big chats), or a chat this
// browser already uploaded ("fromChatId"). Small files may still come inline as "file0".."file4".
export async function POST(request: Request) {
  const form = await request.formData();
  let meta: { lang: ReportLang; note?: string; email?: string; meName: string; chats: ChatMeta[] };
  try {
    meta = JSON.parse(String(form.get("meta") ?? ""));
  } catch {
    return Response.json({ error: "badParams" }, { status: 400 });
  }
  const meName = String(meta.meName ?? "").trim().slice(0, 40);
  if (!OFFERED_REPORT_LANGS.includes(meta.lang) || !meName || !Array.isArray(meta.chats)) return Response.json({ error: "badParams" }, { status: 400 });
  if (meta.chats.length < MIN_CHATS || meta.chats.length > MAX_CHATS) return Response.json({ error: "badParams" }, { status: 400 });
  const ip = await ipHash();
  if (!(await uploadAllowed(ip))) return Response.json({ error: "tooManyUploads" }, { status: 429 });
  const session = await ensureSession();

  const chats: { meta: PortraitChat; chat: ParsedChat | null }[] = [];
  for (const [i, c] of meta.chats.entries()) {
    if (!RELATIONS.includes(c.relation)) return Response.json({ error: "badParams" }, { status: 400 });
    let chat: ParsedChat;
    let fromChatId: string | undefined;
    try {
      if (c.fromChatId) {
        // Only a conversation this same browser uploaded can be reused
        const record = await getRecord(c.fromChatId);
        if (!record || record.ownerSession !== session) return Response.json({ error: "notFound" }, { status: 404 });
        chat = await loadChat(record.id);
        fromChatId = record.id;
      } else if (c.upload) {
        // Only this browser's own uploads
        if (!c.upload.startsWith(`incoming/${session}/`)) return Response.json({ error: "notFound" }, { status: 404 });
        const { data, error } = await db().storage.from("chats").download(c.upload);
        if (error || !data) return Response.json({ error: "noFile" }, { status: 400 });
        if (data.size > MAX_UPLOAD_BYTES) return Response.json({ error: "tooBig" }, { status: 413 });
        chat = await loadExport(new Uint8Array(await data.arrayBuffer()));
      } else {
        const file = form.get(`file${i}`);
        if (!(file instanceof File)) return Response.json({ error: "noFile" }, { status: 400 });
        if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "tooBig" }, { status: 413 });
        chat = await loadExport(new Uint8Array(await file.arrayBuffer()));
      }
    } catch (error) {
      return Response.json({ error: error instanceof ExportError ? error.code : "unreadable" }, { status: 422 });
    }
    if (!chat.participants[c.me]) return Response.json({ error: "badParams" }, { status: 400 });
    // The uploader carries the same name in every conversation
    const renamed = renameUploader(chat, c.me, meName);
    chats.push({
      meta: {
        n: i + 1,
        relation: c.relation,
        label: String(c.label ?? "").trim().slice(0, 40) || String(i + 1),
        source: chat.source === "instagram" ? "instagram" : "whatsapp",
        me: c.me,
        participants: renamed.participants,
        stats: computeStats(renamed),
        ...(fromChatId ? { fromChatId } : {}),
      },
      chat: fromChatId ? null : renamed,
    });
  }

  const email = String(meta.email ?? "").trim().toLowerCase();
  const record = await createPortrait({
    ownerSession: session,
    email: EMAIL.test(email) ? email : null,
    lang: meta.lang,
    userNote: String(meta.note ?? "").trim().slice(0, 500) || null,
    meName,
    chats,
    ipHash: ip,
    country: (await visitor()).country,
    source: await visitorSource(),
  });
  // The raw uploads are no longer needed: each chat was re-saved with the portrait
  const incoming = meta.chats.map((c) => c.upload).filter((k): k is string => !!k);
  if (incoming.length) await db().storage.from("chats").remove(incoming).catch(() => null);
  return Response.json({ id: record.id });
}
