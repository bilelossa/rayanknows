import "server-only";
import type Stripe from "stripe";
import { normalizeEmail } from "./free-preview";
import type { Source } from "./source";
import { db } from "./store";
import { sendTelegram } from "./telegram";

// Referral (Oct 2026 pilot): a happy customer shares rayanknows.com/fr?utm_source=parrainage&utm_campaign=<code>.
// The visit's source is kept like any tagged link (proxy.ts, 30 days) and saved on the chat or portrait. Each card
// payment from such a visitor pings the founder on Telegram, who sends the referrer her free report by hand, after
// checking it isn't the referrer buying for herself under another email: same card, same browser, same device (the
// Trybe cookie, which survives a new email), same name on the card or same network as any of her own purchases.

export const REFERRAL_SOURCE = "parrainage";

/** Referral code -> the referrer's own paid chats (her later chats are found from their email and browser) */
const REFERRERS: Record<string, string[]> = {
  charlotte: ["aaf4d4a8-ea50-4b9d-b43f-5599ae9b5d61", "f37072c3-9073-43e1-b516-047c802696ae"],
};

export type Buyer = { owner_session: string | null; ip_hash: string | null; email: string | null };
type Footprint = { cards: Set<string>; names: Set<string>; devices: Set<string>; sessions: Set<string>; networks: Set<string>; emails: Set<string> };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cleanName = (s: string | null | undefined) =>
  s
    ?.normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim() || null;

/** Card fingerprint (the same card, or the same Apple Pay card on the same phone), name on it and device of a checkout */
async function checkoutFacts(client: Stripe, sessionId: string) {
  const session = await client.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent.latest_charge"] });
  const intent = session.payment_intent && typeof session.payment_intent === "object" ? session.payment_intent : null;
  const charge = intent?.latest_charge && typeof intent.latest_charge === "object" ? intent.latest_charge : null;
  return {
    card: charge?.payment_method_details?.card?.fingerprint ?? null,
    names: [session.customer_details?.name, charge?.billing_details?.name].map(cleanName).filter((n): n is string => !!n),
    email: normalizeEmail(session.customer_details?.email),
    device: session.metadata?.trybe_vid || null,
  };
}

/** Everything known about the referrer's own purchases: her chats, the ones from her emails or browsers, their follow-ups */
async function referrerFootprint(client: Stripe, ids: string[]): Promise<Footprint> {
  const fp: Footprint = { cards: new Set(), names: new Set(), devices: new Set(), sessions: new Set(), networks: new Set(), emails: new Set() };
  const { data: own } = await db().from("chats").select("id,owner_session,ip_hash,email,stripe_session_id").in("id", ids);
  const rows = [...(own ?? [])];
  const sessions = [...new Set(rows.map((r) => r.owner_session).filter(Boolean))];
  const emails = [...new Set(rows.map((r) => r.email).filter((e): e is string => !!e))];
  if (sessions.length || emails.length) {
    const or = [...sessions.map((s) => `owner_session.eq."${s}"`), ...emails.map((e) => `email.eq."${e.replace(/"/g, "")}"`)].join(",");
    const { data: more } = await db().from("chats").select("id,owner_session,ip_hash,email,stripe_session_id").eq("paid", true).or(or);
    for (const r of more ?? []) if (!rows.some((x) => x.id === r.id)) rows.push(r);
  }
  const { data: followUps } = await db().from("follow_ups").select("stripe_session_id").in("chat_id", rows.map((r) => r.id));
  for (const r of rows) {
    if (r.owner_session) fp.sessions.add(r.owner_session);
    if (r.ip_hash) fp.networks.add(r.ip_hash);
    const e = normalizeEmail(r.email);
    if (e) fp.emails.add(e);
  }
  const stripeSessions = [...rows.map((r) => r.stripe_session_id), ...(followUps ?? []).map((f) => f.stripe_session_id)].filter(
    (s): s is string => !!s && s.startsWith("cs_live"),
  );
  for (const facts of await Promise.all(stripeSessions.map((s) => checkoutFacts(client, s).catch(() => null)))) {
    if (!facts) continue;
    if (facts.card) fp.cards.add(facts.card);
    facts.names.forEach((n) => fp.names.add(n));
    if (facts.device) fp.devices.add(facts.device);
    if (facts.email) fp.emails.add(facts.email);
  }
  return fp;
}

/** What links a purchase to the referrer: strong signs it is her, then a weaker one (a friend can buy on her wifi) */
export async function compareWithReferrer(client: Stripe, referrerChats: string[], buyer: Buyer, checkoutId: string) {
  const strong: string[] = [];
  const weak: string[] = [];
  // A Stripe hiccup leaves the card, name and device checks out, never the alert
  const [fp, facts] = await Promise.all([referrerFootprint(client, referrerChats), checkoutFacts(client, checkoutId).catch(() => null)]);
  if (!facts) weak.push("carte et appareil non vérifiés (Stripe injoignable)");
  if (facts?.card && fp.cards.has(facts.card)) strong.push("même carte bancaire");
  if (buyer.owner_session && fp.sessions.has(buyer.owner_session)) strong.push("même navigateur");
  if (facts?.device && fp.devices.has(facts.device)) strong.push("même appareil");
  const email = normalizeEmail(buyer.email) ?? facts?.email;
  if (email && fp.emails.has(email)) strong.push("même e-mail");
  if (facts?.names.some((n) => fp.names.has(n))) strong.push("même nom sur la carte");
  if (buyer.ip_hash && fp.networks.has(buyer.ip_hash)) weak.push("même connexion internet (peut être une amie chez elle)");
  return { strong, weak };
}

export async function alertReferralSale(
  client: Stripe,
  sale: { table: "chats" | "portraits"; id: string; checkoutId: string; what: string; paid: string; buyer: string | null },
) {
  const { data } = await db().from(sale.table).select("source,owner_session,ip_hash,email").eq("id", sale.id).maybeSingle<{ source: Source | null } & Buyer>();
  if (data?.source?.source !== REFERRAL_SOURCE) return;
  const code = data.source.campaign ?? "?";

  const known = REFERRERS[code];
  const { strong, weak } = known ? await compareWithReferrer(client, known, data, sale.checkoutId) : { strong: [], weak: [] };

  const verdict = !known
    ? `⚠️ Code « ${esc(code)} » inconnu : personne n'est enregistré sous ce code`
    : strong.length
      ? `❌ C'est très probablement ${esc(code)} elle-même : ${strong.join(", ")}. Pas de cadeau.`
      : weak.length
        ? `⚠️ À vérifier : ${weak.join(", ")}.`
        : `✅ Aucun lien trouvé avec ${esc(code)} (carte, navigateur, appareil, e-mail, nom, réseau) : tu peux lui envoyer son rapport offert.`;
  await sendTelegram(
    [`💛 <b>Vente via un lien de parrainage</b> : ${esc(code)}`, `${esc(sale.what)} · ${esc(sale.paid)}`, `Acheteur : ${esc(sale.buyer ?? "e-mail inconnu")}`, verdict].join("\n"),
  );
}
