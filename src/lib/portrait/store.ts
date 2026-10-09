import "server-only";
import { packChat, PACKED_TYPE, unpackChat } from "../chat/packed";
import type { Source } from "../source";
import type { Usage } from "../ai/pipeline";
import type { ParsedChat, ReportLang } from "../chat/types";
import { db, loadChat, type Payment } from "../store";
import type { PortraitChat, PortraitRecord, PortraitStatus } from "./types";

// Portraits live in their own table; each conversation's messages in the chats bucket under
// portraits/<id>/<n>.json, except one reused from a report the visitor bought (read from that chat).

const BUCKET = "chats";
const UUID = /^[0-9a-f-]{36}$/;

type Row = {
  id: string;
  created_at: string;
  owner_session: string;
  email: string | null;
  lang: ReportLang;
  user_note: string | null;
  chats: PortraitChat[];
  me_name: string;
  preview: string | null;
  report: string | null;
  report_status: PortraitStatus;
  paid: boolean;
  payment: Payment | null;
  stripe_session_id: string | null;
  notes: string[][] | null;
  usage: Usage[];
  access_key: string;
  email_sent_at: string | null;
  country: string | null;
};

const fromRow = (r: Row): PortraitRecord => ({
  id: r.id,
  createdAt: r.created_at,
  ownerSession: r.owner_session,
  email: r.email,
  lang: r.lang,
  userNote: r.user_note,
  chats: r.chats,
  meName: r.me_name,
  preview: r.preview,
  report: r.report,
  reportStatus: r.report_status,
  paid: r.paid,
  payment: r.payment ?? null,
  stripeSessionId: r.stripe_session_id,
  notes: r.notes,
  usage: r.usage ?? [],
  accessKey: r.access_key,
  emailSentAt: r.email_sent_at,
  country: r.country,
});

type Patch = Partial<{
  preview: string;
  report: string;
  reportStatus: PortraitStatus;
  notes: string[][];
  usage: Usage[];
  emailSentAt: string;
}>;

const COLUMNS: Record<keyof Patch, keyof Row> = {
  preview: "preview",
  report: "report",
  reportStatus: "report_status",
  notes: "notes",
  usage: "usage",
  emailSentAt: "email_sent_at",
};

export async function createPortrait(fields: {
  ownerSession: string;
  email: string | null;
  lang: ReportLang;
  userNote: string | null;
  meName: string;
  /** chat is null when the conversation is reused from a bought report (fromChatId) */
  chats: { meta: PortraitChat; chat: ParsedChat | null }[];
  ipHash?: string;
  country?: string | null;
  source?: Source | null;
}): Promise<PortraitRecord> {
  const { data, error } = await db()
    .from("portraits")
    .insert({
      owner_session: fields.ownerSession,
      email: fields.email,
      lang: fields.lang,
      user_note: fields.userNote,
      me_name: fields.meName,
      chats: fields.chats.map((c) => c.meta),
      ...(fields.ipHash ? { ip_hash: fields.ipHash } : {}),
      ...(fields.country ? { country: fields.country } : {}),
      ...(fields.source ? { source: fields.source } : {}),
    })
    .select()
    .single<Row>();
  if (error) throw error;
  for (const { meta, chat } of fields.chats) {
    if (!chat) continue;
    const upload = await db()
      .storage.from(BUCKET)
      .upload(`portraits/${data.id}/${meta.n}.json`, packChat(chat), { contentType: PACKED_TYPE, upsert: true });
    if (upload.error) throw upload.error;
  }
  return fromRow(data);
}

export async function getPortrait(id: string): Promise<PortraitRecord | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db().from("portraits").select().eq("id", id).maybeSingle<Row>();
  return data ? fromRow(data) : null;
}

export async function updatePortrait(id: string, patch: Patch) {
  const row = Object.fromEntries(Object.entries(patch).map(([k, v]) => [COLUMNS[k as keyof Patch], v]));
  const { error } = await db().from("portraits").update(row).eq("id", id);
  if (error) throw error;
}

/** The messages of every conversation, in order. The uploader is already renamed to meName in each. */
export async function loadPortraitChats(record: PortraitRecord): Promise<ParsedChat[]> {
  return Promise.all(
    record.chats.map(async (c) => {
      if (c.fromChatId) return renameUploader(await loadChat(c.fromChatId), c.me, record.meName);
      const { data, error } = await db().storage.from(BUCKET).download(`portraits/${record.id}/${c.n}.json`);
      if (error) throw error;
      return unpackChat(data);
    }),
  );
}

/** Same person, same name in every conversation of a portrait */
export function renameUploader(chat: ParsedChat, alias: string, name: string): ParsedChat {
  if (alias === name) return chat;
  const participants = Object.fromEntries(Object.entries(chat.participants).map(([a, d]) => (a === alias ? [name, name] : [a, d])));
  return { ...chat, participants, messages: chat.messages.map((m) => (m.sender === alias ? { ...m, sender: name } : m)) };
}

/** Marks it paid and starts the writing once; false when another call already did */
export async function claimPortrait(id: string, stripeSessionId: string | null, payment?: Payment) {
  const { data } = await db()
    .from("portraits")
    .update({ report_status: "writing", paid: true, ...(payment ? { payment } : {}), ...(stripeSessionId ? { stripe_session_id: stripeSessionId } : {}) })
    .eq("id", id)
    .in("report_status", ["none", "error"])
    .select("id");
  return (data?.length ?? 0) > 0;
}

export async function listPortraitsForSession(session: string): Promise<PortraitRecord[]> {
  const { data } = await db().from("portraits").select().eq("owner_session", session).order("created_at", { ascending: false }).returns<Row[]>();
  return (data ?? []).map(fromRow);
}

/** Free previews generated today by this browser or IP (anti-abuse) */
export async function countPortraitPreviews(opts: { ownerSession?: string; ipHash?: string; since: string }) {
  let q = db().from("portraits").select("id", { count: "exact", head: true }).gte("created_at", opts.since).not("preview", "is", null);
  if (opts.ownerSession) q = q.eq("owner_session", opts.ownerSession);
  if (opts.ipHash) q = q.eq("ip_hash", opts.ipHash);
  const { count } = await q;
  return count ?? 0;
}

/** For the admin: portraits since a date, without the long texts */
export async function listPortraitsSince(since: Date) {
  const { data, error } = await db()
    .from("portraits")
    .select("id, created_at, email, lang, chats, me_name, has_preview:preview, report_status, paid, payment, stripe_session_id, usage, country")
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return (data ?? []) as unknown as (Pick<Row, "id" | "created_at" | "email" | "lang" | "chats" | "me_name" | "report_status" | "paid" | "payment" | "stripe_session_id" | "usage" | "country"> & { has_preview: string | null })[];
}
