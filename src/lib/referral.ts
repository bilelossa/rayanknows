import "server-only";
import type { Source } from "./source";
import { db } from "./store";
import { sendTelegram } from "./telegram";

// Referral (Oct 2026 pilot): a happy customer shares rayanknows.com/fr?utm_source=parrainage&utm_campaign=<name>.
// The visit's source is kept like any tagged link (proxy.ts, 30 days) and saved on the chat or portrait. Each card
// payment from such a visitor pings the founder on Telegram, who sends the referrer her free report by hand.

export const REFERRAL_SOURCE = "parrainage";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function alertReferralSale(sale: { table: "chats" | "portraits"; id: string; what: string; paid: string; buyer: string | null }) {
  const { data } = await db().from(sale.table).select("source").eq("id", sale.id).maybeSingle<{ source: Source | null }>();
  if (data?.source?.source !== REFERRAL_SOURCE) return;
  const referrer = data.source.campaign ?? "?";
  await sendTelegram(
    [
      `💛 <b>Vente via un lien de parrainage</b> : ${esc(referrer)}`,
      `${esc(sale.what)} · ${esc(sale.paid)}`,
      `Acheteur : ${esc(sale.buyer ?? "e-mail inconnu")}`,
      `À faire : envoyer à ${esc(referrer)} son rapport offert (si ce n'est pas elle qui a acheté).`,
    ].join("\n"),
  );
}
