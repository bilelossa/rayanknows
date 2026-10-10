import "server-only";
import { db } from "./store";

// One free preview per person and per product (report, portrait), until they have paid once by card.
// A "person" is any of: the same browser session, the same email (normalized, so sarah.b+2@gmail.com is
// sarahb@gmail.com), or the same network in the last 48 h (a private window with a new email on the same
// phone or wifi; kept short because strangers can share a mobile network). Checked on the server, before
// any AI call: a blocked visitor costs nothing and can still buy the report.

const NETWORK_HOURS = 48;
/** The founder's own tests never count */
const EXEMPT = new Set(["bilelosa@gmail.com"]);

export function normalizeEmail(email: string | null | undefined) {
  const e = email?.trim().toLowerCase();
  if (!e || !e.includes("@")) return null;
  const [local, domain] = e.split("@");
  const base = local.split("+")[0];
  return domain === "gmail.com" || domain === "googlemail.com" ? `${base.replace(/\./g, "")}@gmail.com` : `${base}@${domain}`;
}

type Who = { session: string; email: string | null; ipHash: string | null };
type Row = { id: string; owner_session: string; email: string | null; ip_hash: string | null; created_at: string };

/** Someone who paid by card once (a report or a portrait) previews freely */
async function hasPaid(who: Who, emails: string[]) {
  const or = [`owner_session.eq."${who.session}"`, ...emails.map((e) => `email.eq."${e.replace(/"/g, "")}"`)].join(",");
  const [chats, portraits] = await Promise.all([
    db().from("chats").select("id", { count: "exact", head: true }).eq("payment->>method", "card").or(or),
    db().from("portraits").select("id", { count: "exact", head: true }).eq("payment->>method", "card").or(or),
  ]);
  return (chats.count ?? 0) + (portraits.count ?? 0) > 0;
}

/**
 * The earlier free preview this person already had for this product, if any (then this one is refused).
 * `sameSession` says whether it can be linked back to (it belongs to this browser).
 */
export async function earlierFreePreview(product: "report" | "portrait", excludeId: string, who: Who): Promise<{ id: string; sameSession: boolean } | null> {
  const key = normalizeEmail(who.email);
  if (key && EXEMPT.has(key)) return null;
  const table = product === "report" ? "chats" : "portraits";
  const since = new Date(Date.now() - NETWORK_HOURS * 3600_000).toISOString();
  const domain = key?.split("@")[1];

  const queries = [
    db().from(table).select("id,owner_session,email,ip_hash,created_at").eq("owner_session", who.session).not("preview", "is", null).neq("id", excludeId).limit(5),
    who.ipHash ? db().from(table).select("id,owner_session,email,ip_hash,created_at").eq("ip_hash", who.ipHash).gte("created_at", since).not("preview", "is", null).neq("id", excludeId).limit(5) : null,
    // Same mailbox under another spelling: compared once normalized
    domain ? db().from(table).select("id,owner_session,email,ip_hash,created_at").ilike("email", domain === "gmail.com" ? "%@g%mail.com" : `%@${domain}`).not("preview", "is", null).neq("id", excludeId).limit(5000) : null,
  ].filter((q) => q !== null);
  const results = await Promise.all(queries);
  const rows: Row[] = [];
  for (const r of results) {
    if (r.error) throw r.error;
    rows.push(...((r.data ?? []) as Row[]));
  }
  const matches = rows
    // The founder's own tests are never someone's earlier preview
    .filter((r) => !EXEMPT.has(normalizeEmail(r.email) ?? ""))
    .filter((r) => r.owner_session === who.session || (who.ipHash && r.ip_hash === who.ipHash && r.created_at >= since) || (key && normalizeEmail(r.email) === key));
  if (!matches.length) return null;

  const emails = [...new Set([who.email, ...matches.map((m) => m.email)].filter((e): e is string => !!e).map((e) => e.trim().toLowerCase()))];
  if (await hasPaid(who, emails)) return null;

  const mine = matches.find((m) => m.owner_session === who.session);
  return mine ? { id: mine.id, sameSession: true } : { id: matches[0].id, sameSession: false };
}
