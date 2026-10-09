import "server-only";
import type { Payment } from "../store";
import { db, getRecord, type ChatRecord } from "../store";
import type { JokerAnswer, JokerInput, JokerMode } from "./types";

// Jokers are credits held by a buyer: +1 with each report bought, +10 per pack, -1 per use (joker_credits,
// one row per movement, `ref` unique so a grant or a use can never happen twice). A buyer is their email
// (the one the report was bought with, so a phone and a laptop share the same Jokers); the session only
// when a report has no email. Schema: supabase/schema.sql.

export type Wallet = { email: string | null; session: string };

export const walletOf = (record: Pick<ChatRecord, "email" | "ownerSession">): Wallet => ({
  email: record.email?.trim().toLowerCase() || null,
  session: record.ownerSession,
});

/** The column and value a wallet is found by */
const key = (w: Wallet): [string, string] => (w.email ? ["email", w.email] : ["session", w.session]);

export async function jokerBalance(w: Wallet): Promise<number> {
  const { data, error } = await db().from("joker_credits").select("delta").eq(...key(w)).limit(10_000);
  if (error) throw error;
  return Math.max(0, (data ?? []).reduce((sum, r) => sum + (r.delta as number), 0));
}

/** Adds (or, negative, takes) Jokers. False when this `ref` already happened (a webhook and a return page racing) */
export async function moveJokers(w: Wallet, delta: number, reason: "report" | "pack" | "use" | "gift", ref: string, payment?: Payment) {
  const { error } = await db()
    .from("joker_credits")
    .insert({ email: w.email, session: w.session, delta, reason, ref, payment: payment ?? null });
  if (error?.code === "23505") return false;
  if (error) throw error;
  return true;
}

/** The free Joker that comes with a bought report (any paid report: card, code or test) */
export async function grantReportJoker(chatId: string) {
  const record = await getRecord(chatId);
  if (!record?.paid) return false;
  return moveJokers(walletOf(record), 1, "report", `report:${chatId}`);
}

export type JokerRow = { id: string; createdAt: string; mode: JokerMode; input: JokerInput; answer: JokerAnswer | null };

export async function saveJoker(fields: { chatId: string; wallet: Wallet; mode: JokerMode; input: JokerInput; answer: JokerAnswer; usage: unknown }) {
  const { data, error } = await db()
    .from("jokers")
    .insert({ chat_id: fields.chatId, session: fields.wallet.session, email: fields.wallet.email, mode: fields.mode, input: fields.input, answer: fields.answer, usage: fields.usage })
    .select("id, created_at")
    .single();
  if (error) throw error;
  return { id: data.id as string, createdAt: data.created_at as string };
}

export async function listJokers(chatId: string, limit = 20): Promise<JokerRow[]> {
  const { data, error } = await db().from("jokers").select("id, created_at, mode, input, answer").eq("chat_id", chatId).order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => ({ id: r.id, createdAt: r.created_at, mode: r.mode, input: r.input, answer: r.answer }));
}

/** Uses of a wallet since a date, to cap a runaway day */
export async function countJokerUses(w: Wallet, since: Date) {
  const { count, error } = await db().from("jokers").select("id", { count: "exact", head: true }).eq(...key(w)).gte("created_at", since.toISOString());
  if (error) throw error;
  return count ?? 0;
}

/** Paid reports emailed 3 to 48 h ago whose buyer never used a Joker and still has one: the reminder email */
export async function listJokerNudgeCandidates(now: Date, limit = 50): Promise<ChatRecord[]> {
  const { data, error } = await db()
    .from("chats")
    .select("id")
    .eq("paid", true)
    .eq("report_status", "done")
    .not("email", "is", null)
    .is("joker_nudge_sent_at", null)
    .lte("email_sent_at", new Date(now.getTime() - 3 * 3600_000).toISOString())
    .gte("email_sent_at", new Date(now.getTime() - 48 * 3600_000).toISOString())
    .limit(limit);
  if (error) throw error;
  const out: ChatRecord[] = [];
  for (const { id } of data ?? []) {
    const record = await getRecord(id);
    if (!record) continue;
    const w = walletOf(record);
    const { count } = await db().from("jokers").select("id", { count: "exact", head: true }).eq(...key(w));
    if ((count ?? 0) > 0) {
      await markJokerNudged(id, now); // used already: never remind
      continue;
    }
    if ((await jokerBalance(w)) > 0) out.push(record);
  }
  return out;
}

export async function markJokerNudged(id: string, at: Date) {
  const { error } = await db().from("chats").update({ joker_nudge_sent_at: at.toISOString() }).eq("id", id);
  if (error) throw error;
}
