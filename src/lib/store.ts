import "server-only";
import { packChat, PACKED_TYPE, unpackChat } from "./chat/packed";
import type { Source } from "./source";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { FollowUpTopic, Usage } from "./ai/pipeline";
import type { ChatStats } from "./chat/stats";
import type { ChatKind, ParsedChat, ReportLang } from "./chat/types";

// Supabase (Postgres + private storage), accessed only from the server with the secret key.
// Schema: supabase/schema.sql

export type ReportStatus = "none" | "writing" | "done" | "error";
export type FollowUpStatus = "awaiting_payment" | "writing" | "done" | "error";

export type FollowUp = { id: string; createdAt: string; request: string; report: string | null; status: FollowUpStatus };

/**
 * How a purchase was really paid. Only "card" is a sale: a live Stripe payment with money in it.
 * "promo" is a 100 % code, "test" a Stripe test-mode checkout, "none" unlocked without Stripe (dev).
 */
export type Payment = {
  method: "card" | "promo" | "test" | "none";
  /** What the customer paid, in their currency (0 for a 100 % code) */
  amount: number;
  currency: string;
  /** Promotion code typed on Stripe's page, if any (a partial code still makes a "card" sale) */
  code: string | null;
  /** Amount taken off by the code, in the same currency */
  discount: number;
  sessionId: string | null;
  at: string;
};

export type ChatRecord = {
  id: string;
  createdAt: string;
  ownerSession: string;
  email: string | null;
  kind: ChatKind;
  lang: ReportLang;
  uploaderAlias: string | null;
  userNote: string | null;
  /** alias -> display name */
  participants: Record<string, string>;
  stats: ChatStats;
  preview: string | null;
  report: string | null;
  reportStatus: ReportStatus;
  paid: boolean;
  stripeSessionId: string | null;
  /** Reading notes of long chats, reused by follow-up reports */
  notes: string[] | null;
  /** Deep-dive ideas shown under the report */
  suggestions: FollowUpTopic[] | null;
  usage: Usage[];
  accessKey: string;
  shareId: string;
  emailSentAt: string | null;
  payment: Payment | null;
  /** A/B test arm when sent ("low.shown", "high.hidden"…, see lib/ab.ts); null before the test */
  ab: string | null;
};

type Row = {
  id: string;
  created_at: string;
  owner_session: string;
  email: string | null;
  kind: ChatKind;
  lang: ReportLang;
  uploader_alias: string | null;
  user_note: string | null;
  participants: Record<string, string>;
  stats: ChatStats;
  preview: string | null;
  report: string | null;
  report_status: ReportStatus;
  paid: boolean;
  stripe_session_id: string | null;
  notes: string[] | null;
  suggestions: FollowUpTopic[] | null;
  usage: Usage[];
  access_key: string;
  share_id: string;
  email_sent_at: string | null;
  payment: Payment | null;
  ab?: string | null;
};

const BUCKET = "chats";
const UUID = /^[0-9a-f-]{36}$/;

let client: SupabaseClient | null = null;
function db() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY manquants dans .env.local");
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

const fromRow = (r: Row): ChatRecord => ({
  id: r.id,
  createdAt: r.created_at,
  ownerSession: r.owner_session,
  email: r.email,
  kind: r.kind,
  lang: r.lang,
  uploaderAlias: r.uploader_alias,
  userNote: r.user_note,
  participants: r.participants,
  stats: r.stats,
  preview: r.preview,
  report: r.report,
  reportStatus: r.report_status,
  paid: r.paid,
  stripeSessionId: r.stripe_session_id,
  notes: r.notes,
  suggestions: r.suggestions,
  usage: r.usage ?? [],
  accessKey: r.access_key,
  shareId: r.share_id,
  emailSentAt: r.email_sent_at,
  payment: r.payment ?? null,
  ab: r.ab ?? null,
});

type Patch = Partial<Omit<ChatRecord, "id" | "createdAt" | "accessKey" | "shareId">>;

const toRow = (p: Patch) => {
  const map: Record<string, keyof Row> = {
    ownerSession: "owner_session",
    uploaderAlias: "uploader_alias",
    userNote: "user_note",
    reportStatus: "report_status",
    stripeSessionId: "stripe_session_id",
    emailSentAt: "email_sent_at",
  };
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [map[k] ?? k, v]));
};

export async function createRecord(fields: {
  chat: ParsedChat;
  stats: ChatStats;
  kind: ChatKind;
  lang: ReportLang;
  uploaderAlias: string | null;
  userNote: string | null;
  ownerSession: string;
  email: string | null;
  ipHash?: string;
  country?: string | null;
  ab?: string | null;
  source?: Source | null;
}): Promise<ChatRecord> {
  const { chat, ipHash, country, ...rest } = fields;
  const { data, error } = await db()
    .from("chats")
    .insert({ ...toRow({ ...rest, participants: chat.participants }), ...(ipHash ? { ip_hash: ipHash } : {}), ...(country ? { country } : {}) })
    .select()
    .single<Row>();
  if (error) throw error;
  const upload = await db()
    .storage.from(BUCKET)
    .upload(`${data.id}.json`, packChat(chat), { contentType: PACKED_TYPE, upsert: true });
  if (upload.error) throw upload.error;
  return fromRow(data);
}

export async function getRecord(id: string): Promise<ChatRecord | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db().from("chats").select().eq("id", id).maybeSingle<Row>();
  return data ? fromRow(data) : null;
}

export async function getRecordByShareId(shareId: string): Promise<ChatRecord | null> {
  if (!/^[0-9a-f]{14}$/.test(shareId)) return null;
  const { data } = await db().from("chats").select().eq("share_id", shareId).maybeSingle<Row>();
  return data ? fromRow(data) : null;
}

/** The full parsed conversation (only needed to generate). */
export async function loadChat(id: string): Promise<ParsedChat> {
  const { data, error } = await db().storage.from(BUCKET).download(`${id}.json`);
  if (error) throw error;
  return unpackChat(data);
}

export async function updateRecord(id: string, patch: Patch) {
  const { error } = await db().from("chats").update(toRow(patch)).eq("id", id);
  if (error) throw error;
}

/** Conversations created from this browser, newest first. */
export async function listRecordsForSession(session: string): Promise<(ChatRecord & { followUpCount: number })[]> {
  const { data } = await db()
    .from("chats")
    .select("*, follow_ups(count)")
    .eq("owner_session", session)
    .order("created_at", { ascending: false })
    .returns<(Row & { follow_ups: { count: number }[] })[]>();
  return (data ?? []).map((r) => ({ ...fromRow(r), followUpCount: r.follow_ups?.[0]?.count ?? 0 }));
}

// ---------- follow-ups ----------

type FollowUpRow = { id: string; created_at: string; request: string; report: string | null; status: FollowUpStatus; chat_id: string };
const fromFollowUp = (r: FollowUpRow): FollowUp => ({ id: r.id, createdAt: r.created_at, request: r.request, report: r.report, status: r.status });

export async function listFollowUps(chatId: string): Promise<FollowUp[]> {
  const { data } = await db().from("follow_ups").select().eq("chat_id", chatId).order("created_at").returns<FollowUpRow[]>();
  return (data ?? []).map(fromFollowUp);
}

export async function createFollowUp(chatId: string, request: string): Promise<FollowUp> {
  const { data, error } = await db().from("follow_ups").insert({ chat_id: chatId, request }).select().single<FollowUpRow>();
  if (error) throw error;
  return fromFollowUp(data);
}

export async function getFollowUp(id: string): Promise<(FollowUp & { chatId: string }) | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db().from("follow_ups").select().eq("id", id).maybeSingle<FollowUpRow>();
  return data ? { ...fromFollowUp(data), chatId: data.chat_id } : null;
}

export async function updateFollowUp(id: string, patch: { report?: string; status?: FollowUpStatus; stripeSessionId?: string }) {
  const { stripeSessionId, ...rest } = patch;
  const { error } = await db()
    .from("follow_ups")
    .update({ ...rest, ...(stripeSessionId ? { stripe_session_id: stripeSessionId } : {}) })
    .eq("id", id);
  if (error) throw error;
}

// ---------- claims: make sure a paid generation starts exactly once ----------

/** Atomically flips the report from "none" to "writing". Returns false if someone else already started it. */
export async function claimReport(id: string, stripeSessionId: string | null, payment?: Payment) {
  const { data } = await db()
    .from("chats")
    .update({ report_status: "writing", paid: true, ...(payment ? { payment } : {}), ...(stripeSessionId ? { stripe_session_id: stripeSessionId } : {}) })
    .eq("id", id)
    .in("report_status", ["none", "error"])
    .select("id");
  return (data?.length ?? 0) > 0;
}

export async function claimFollowUp(id: string, stripeSessionId: string | null, payment?: Payment) {
  const { data } = await db()
    .from("follow_ups")
    .update({ status: "writing", ...(payment ? { payment } : {}), ...(stripeSessionId ? { stripe_session_id: stripeSessionId } : {}) })
    .eq("id", id)
    .in("status", ["awaiting_payment", "error"])
    .select("id");
  return (data?.length ?? 0) > 0;
}

/** Fills in how an older purchase was paid (recorded before payments were stored) */
export async function savePayment(table: "chats" | "follow_ups" | "portraits", id: string, payment: Payment) {
  const { error } = await db().from(table).update({ payment }).eq("id", id).is("payment", null);
  if (error) throw error;
}

/**
 * Has this visitor really bought a report: a card payment on live Stripe (not a promo code, a test or a
 * preview)? Recognised by the browser's session cookie, or by the email when they come back elsewhere.
 */
export async function hasBoughtReport(who: { ownerSession?: string | null; email?: string | null }) {
  // A buyer often comes back on another device or browser (phone vs computer, Instagram's browser vs
  // Safari): that session also counts as a buyer when it used an email address that paid by card
  const emails = new Set<string>();
  if (who.email?.trim()) emails.add(who.email.trim());
  if (who.ownerSession) for (const e of await sessionEmails(who.ownerSession)) emails.add(e);
  // Values quoted for PostgREST's or= syntax; each email as typed and in lower case
  const or = [
    who.ownerSession && `owner_session.eq."${who.ownerSession}"`,
    ...[...emails].flatMap((e) => [...new Set([e, e.toLowerCase()])].map((v) => `email.eq."${v.replace(/"/g, "")}"`)),
  ].filter(Boolean);
  if (!or.length) return false;
  const { count } = await db().from("chats").select("id", { count: "exact", head: true }).eq("payment->>method", "card").or(or.join(","));
  return (count ?? 0) > 0;
}

/** Email addresses this browser session gave with its chats and portraits */
async function sessionEmails(session: string) {
  const [chats, portraits] = await Promise.all([
    db().from("chats").select("email").eq("owner_session", session).not("email", "is", null).limit(50),
    db().from("portraits").select("email").eq("owner_session", session).not("email", "is", null).limit(50),
  ]);
  return [...new Set([...(chats.data ?? []), ...(portraits.data ?? [])].map((r) => String(r.email).trim()).filter(Boolean))].slice(0, 10);
}

/** The A/B arm of this session's latest chat sent during the test, so all its chats get the same one */
export async function sessionAb(session: string | null | undefined): Promise<string | null> {
  if (!session) return null;
  const { data, error } = await db().from("chats").select("ab").eq("owner_session", session).not("ab", "is", null).order("created_at", { ascending: false }).limit(1);
  if (error) console.error("sessionAb", error.message);
  return (data?.[0]?.ab as string | undefined) ?? null;
}

/** Unpaid conversations created recently by a session or an IP (anti-abuse) */
export async function countRecent(opts: { ownerSession?: string; ipHash?: string; since: string; previewOnly?: boolean }) {
  let q = db().from("chats").select("id", { count: "exact", head: true }).gte("created_at", opts.since).eq("paid", false);
  if (opts.ownerSession) q = q.eq("owner_session", opts.ownerSession);
  if (opts.ipHash) q = q.eq("ip_hash", opts.ipHash);
  if (opts.previewOnly) q = q.not("preview", "is", null);
  const { count } = await q;
  return count ?? 0;
}

// ---------- founder dashboard ----------

/** Meta ad spend saved by scripts/push-meta-spend.mjs (used when the site has no Meta token) */
export async function readMetaSpendFile(): Promise<{ updatedAt: string; rows: { day: string; country: string | null; spend: number; clicks: number }[] } | null> {
  const { data } = await db().storage.from(BUCKET).download("admin/meta-spend.json");
  return data ? JSON.parse(await data.text()) : null;
}

export type AdminChat = {
  id: string;
  createdAt: string;
  kind: ChatKind;
  paid: boolean;
  reportStatus: ReportStatus;
  email: string | null;
  emailSentAt: string | null;
  usage: Usage[];
  messages: number;
  names: string;
  previewDone: boolean;
  country: string | null;
  /** App the export came from */
  source: "whatsapp" | "instagram";
  payment: Payment | null;
  stripeSessionId: string | null;
};

/** Conversations uploaded since `since`, newest first (lightweight columns only) */
export async function listChatsSince(since: Date): Promise<AdminChat[]> {
  const { data, error } = await db()
    .from("chats")
    .select("id, created_at, kind, paid, report_status, email, email_sent_at, usage, participants, total:stats->totalMessages, source:stats->>source, has_preview:preview, country, payment, stripe_session_id")
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .limit(10000)
    .returns<
      (Pick<Row, "id" | "created_at" | "kind" | "paid" | "report_status" | "email" | "email_sent_at" | "usage" | "participants"> & {
        total: number;
        has_preview: string | null;
        country: string | null;
        source: string | null;
        payment: Payment | null;
        stripe_session_id: string | null;
      })[]
    >();
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    kind: r.kind,
    paid: r.paid,
    reportStatus: r.report_status,
    email: r.email,
    emailSentAt: r.email_sent_at,
    usage: r.usage ?? [],
    messages: r.total ?? 0,
    names: Object.keys(r.participants ?? {}).slice(0, 3).join(" & "),
    previewDone: !!r.has_preview,
    country: r.country,
    source: r.source === "instagram" ? "instagram" : "whatsapp",
    payment: r.payment ?? null,
    stripeSessionId: r.stripe_session_id,
  }));
}

export async function listFollowUpsSince(
  since: Date,
): Promise<{ id: string; chatId: string; createdAt: string; status: FollowUpStatus; payment: Payment | null; stripeSessionId: string | null }[]> {
  const { data } = await db()
    .from("follow_ups")
    .select("id, chat_id, created_at, status, payment, stripe_session_id")
    .gte("created_at", since.toISOString())
    .returns<(Pick<FollowUpRow, "id" | "chat_id" | "created_at" | "status"> & { payment: Payment | null; stripe_session_id: string | null })[]>();
  return (data ?? []).map((r) => ({ id: r.id, chatId: r.chat_id, createdAt: r.created_at, status: r.status, payment: r.payment ?? null, stripeSessionId: r.stripe_session_id }));
}

// ---------- reviews ----------

export type Review = {
  id: string;
  chatId: string | null;
  createdAt: string;
  rating: number;
  text: string;
  name: string;
  kind: ChatKind | null;
  lang: string | null;
  country: string | null;
  consent: boolean;
  approved: boolean;
};

type ReviewRow = {
  id: string;
  chat_id: string | null;
  created_at: string;
  rating: number;
  text: string;
  name: string;
  kind: ChatKind | null;
  lang: string | null;
  country: string | null;
  consent: boolean;
  approved: boolean;
};

const fromReview = (r: ReviewRow): Review => ({
  id: r.id,
  chatId: r.chat_id,
  createdAt: r.created_at,
  rating: r.rating,
  text: r.text,
  name: r.name,
  kind: r.kind,
  lang: r.lang,
  country: r.country,
  consent: r.consent,
  approved: r.approved,
});

/** One review per conversation: writing again replaces it (and it goes back to moderation) */
export async function saveReview(review: Omit<Review, "id" | "createdAt" | "approved"> & { chatId: string }) {
  const { error } = await db()
    .from("reviews")
    .upsert(
      {
        chat_id: review.chatId,
        rating: review.rating,
        text: review.text,
        name: review.name,
        kind: review.kind,
        lang: review.lang,
        country: review.country,
        consent: review.consent,
        approved: false,
      },
      { onConflict: "chat_id" },
    );
  if (error) throw error;
}

export async function getReviewForChat(chatId: string): Promise<Review | null> {
  if (!UUID.test(chatId)) return null;
  const { data } = await db().from("reviews").select().eq("chat_id", chatId).maybeSingle<ReviewRow>();
  return data ? fromReview(data) : null;
}

/** Published on the home page: approved by the founder and agreed to by the customer */
export async function listPublicReviews(limit = 30): Promise<Review[]> {
  const { data } = await db()
    .from("reviews")
    .select()
    .eq("approved", true)
    .eq("consent", true)
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<ReviewRow[]>();
  return (data ?? []).map(fromReview);
}

export async function listAllReviews(limit = 200): Promise<Review[]> {
  const { data } = await db().from("reviews").select().order("created_at", { ascending: false }).limit(limit).returns<ReviewRow[]>();
  return (data ?? []).map(fromReview);
}

/** The language the review is written in (detected once saved; the form only knows the site language) */
export async function setReviewLang(chatId: string, lang: string) {
  const { error } = await db().from("reviews").update({ lang }).eq("chat_id", chatId);
  if (error) throw error;
}

export async function setReviewApproved(id: string, approved: boolean) {
  if (!UUID.test(id)) return;
  const { error } = await db().from("reviews").update({ approved }).eq("id", id);
  if (error) throw error;
}

/** Reports emailed 24 to 72 hours ago, never asked for a review and without one yet */
export async function listReviewRequestCandidates(now: Date, limit = 50): Promise<ChatRecord[]> {
  const { data, error } = await db()
    .from("chats")
    .select("*, reviews(id)")
    .eq("report_status", "done")
    .not("email", "is", null)
    .is("review_requested_at", null)
    .lte("email_sent_at", new Date(now.getTime() - 24 * 3_600_000).toISOString())
    .gte("email_sent_at", new Date(now.getTime() - 72 * 3_600_000).toISOString())
    .limit(limit)
    .returns<(Row & { reviews: { id: string }[] | { id: string } | null })[]>();
  if (error) throw error;
  return (data ?? []).filter((r) => !r.reviews || (Array.isArray(r.reviews) && !r.reviews.length)).map(fromRow);
}

export async function markReviewRequested(id: string, at: Date) {
  const { error } = await db().from("chats").update({ review_requested_at: at.toISOString() }).eq("id", id);
  if (error) throw error;
}

// ---------- marketing emails ----------

/** Saw the preview 1 to 48 hours ago, didn't buy, never nudged; the latest chat per email only */
export async function listNudgeCandidates(now: Date, limit = 50): Promise<ChatRecord[]> {
  const { data, error } = await db()
    .from("chats")
    .select()
    .eq("paid", false)
    .not("preview", "is", null)
    .not("email", "is", null)
    .is("nudge_sent_at", null)
    .lte("created_at", new Date(now.getTime() - 3_600_000).toISOString())
    .gte("created_at", new Date(now.getTime() - 48 * 3_600_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<Row[]>();
  if (error) throw error;
  const seen = new Set<string>();
  return (data ?? []).map(fromRow).filter((r) => {
    const email = r.email!.toLowerCase();
    if (seen.has(email)) return false;
    seen.add(email);
    return true;
  });
}

export async function markNudged(ids: string[], at: Date) {
  if (!ids.length) return;
  const { error } = await db().from("chats").update({ nudge_sent_at: at.toISOString() }).in("id", ids);
  if (error) throw error;
}

/** Emails of the same person already nudged or who already paid: no nudge for them */
export async function nudgeBlocked(email: string, exceptId: string) {
  const { data } = await db()
    .from("chats")
    .select("id")
    .eq("email", email)
    .neq("id", exceptId)
    .or("paid.eq.true,nudge_sent_at.not.is.null")
    .limit(1);
  return !!data?.length;
}

export async function isOptedOut(email: string) {
  const { data } = await db().from("email_optouts").select("email").eq("email", email.toLowerCase()).maybeSingle();
  return !!data;
}

export async function optOut(email: string) {
  const { error } = await db().from("email_optouts").upsert({ email: email.toLowerCase() });
  if (error) throw error;
}

// ---------- creator applications (/creators, sorted in /admin/creators) ----------

export type CreatorStatus = "new" | "shortlist" | "trial" | "team" | "rejected";

export type CreatorApplication = {
  id: string;
  createdAt: string;
  updatedAt: string;
  firstName: string;
  email: string;
  country: string | null;
  ipCountry: string | null;
  languages: string[];
  tiktok: string | null;
  instagram: string | null;
  /** International format, digits only after the + (e.g. +15551234567) */
  whatsapp: string | null;
  videoUrl: string | null;
  followers: string | null;
  pitch: string;
  lang: string;
  status: CreatorStatus;
  score: number | null;
  notes: string | null;
};

type CreatorRow = {
  id: string;
  created_at: string;
  updated_at: string;
  first_name: string;
  email: string;
  country: string | null;
  ip_country: string | null;
  languages: string[] | null;
  tiktok: string | null;
  instagram: string | null;
  whatsapp: string | null;
  video_url: string | null;
  followers: string | null;
  pitch: string;
  lang: string;
  status: CreatorStatus;
  score: number | null;
  notes: string | null;
};

const fromCreatorRow = (r: CreatorRow): CreatorApplication => ({
  id: r.id,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  firstName: r.first_name,
  email: r.email,
  country: r.country,
  ipCountry: r.ip_country,
  languages: r.languages ?? [],
  tiktok: r.tiktok,
  instagram: r.instagram,
  whatsapp: r.whatsapp,
  videoUrl: r.video_url,
  followers: r.followers,
  pitch: r.pitch,
  lang: r.lang,
  status: r.status,
  score: r.score,
  notes: r.notes,
});

/** Applying again with the same email updates the application (and keeps the founder's status, score and notes) */
export async function saveCreatorApplication(a: Omit<CreatorApplication, "id" | "createdAt" | "updatedAt" | "status" | "score" | "notes"> & { ipHash: string }) {
  const { data: before } = await db().from("creator_applications").select("id").eq("email", a.email.toLowerCase()).maybeSingle();
  const { data, error } = await db()
    .from("creator_applications")
    .upsert(
      {
        first_name: a.firstName,
        email: a.email.toLowerCase(),
        country: a.country,
        ip_country: a.ipCountry,
        languages: a.languages,
        tiktok: a.tiktok,
        instagram: a.instagram,
        whatsapp: a.whatsapp,
        video_url: a.videoUrl,
        followers: a.followers,
        pitch: a.pitch,
        lang: a.lang,
        ip_hash: a.ipHash,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "email" },
    )
    .select()
    .single<CreatorRow>();
  if (error) throw error;
  return { application: fromCreatorRow(data), again: !!before };
}

export async function countRecentCreatorApplications(ipHash: string, since: string) {
  const { count, error } = await db()
    .from("creator_applications")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("updated_at", since);
  if (error) throw error;
  return count ?? 0;
}

export async function listCreatorApplications(limit = 500): Promise<CreatorApplication[]> {
  const { data, error } = await db().from("creator_applications").select().order("created_at", { ascending: false }).limit(limit).returns<CreatorRow[]>();
  if (error) throw error;
  return (data ?? []).map(fromCreatorRow);
}

export async function updateCreatorApplication(id: string, patch: { status?: CreatorStatus; score?: number | null; notes?: string | null }) {
  if (!UUID.test(id)) return;
  const { error } = await db().from("creator_applications").update(patch).eq("id", id);
  if (error) throw error;
}

export { db };
