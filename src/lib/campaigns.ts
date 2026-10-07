import "server-only";
import { parseAb, priceArmOf } from "./ab";
import { comeBackEmail, reviewEmail, sendComeBack, sendReviewRequest } from "./email";
import { formatMoney, reportLaunchOf } from "./pricing";
import { splitReport } from "./report-format";
import { db } from "./store";

// The founder's two email campaigns, sent from /admin/campaigns after he has seen the list and the emails:
//  - "comeBack": everyone who saw a free preview with their email and never paid anything, one email each
//  - "review": every real card buyer who hasn't reviewed yet: their review against -50 % on the next report
// Nobody who unsubscribed, nobody unticked by the founder, never twice (Resend idempotency keys).

export type CampaignId = "comeBack" | "review";
/** Changing this lets the same campaign be sent again one day (new idempotency keys) */
export const COME_BACK_RUN = "come-back-2026-10";

export type Recipient = {
  chatId: string;
  email: string;
  lang: string;
  country: string | null;
  createdAt: string;
  names: string;
  /** What the email talks about: the preview's or the report's title */
  title: string;
  accessKey: string;
  preview: string;
  totalMessages: number;
  /** A/B test arm of the chat (its price), see lib/ab.ts */
  ab?: string | null;
  /** Earlier chats of the same person, left out (one email per address) */
  others: number;
};

type Row = {
  id: string;
  created_at: string;
  email: string | null;
  lang: string;
  country: string | null;
  participants: Record<string, string>;
  stats: { totalMessages?: number };
  preview: string | null;
  report: string | null;
  report_status: string;
  paid: boolean;
  payment: { method?: string } | null;
  access_key: string;
  ab?: string | null;
};

const names = (participants: Record<string, string>) => Object.keys(participants ?? {}).slice(0, 3).join(" & ");

async function all<T>(table: string, select: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from(table).select(select).range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

export async function listRecipients(campaign: CampaignId): Promise<Recipient[]> {
  const [chats, portraits, optouts, reviews] = await Promise.all([
    all<Row>("chats", "id,created_at,email,lang,country,participants,stats,preview,report,report_status,paid,payment,access_key,ab"),
    all<{ email: string | null; paid: boolean }>("portraits", "email,paid"),
    all<{ email: string }>("email_optouts", "email"),
    all<{ chat_id: string | null }>("reviews", "chat_id"),
  ]);
  const lower = (e: string | null) => e?.trim().toLowerCase() ?? "";
  const optedOut = new Set(optouts.map((o) => lower(o.email)));
  const reviewed = new Set(reviews.map((r) => r.chat_id));
  // Anyone who ever got anything paid (card, code or test) is not a "never paid" person
  const everPaid = new Set([...chats, ...portraits].filter((r) => r.paid && r.email).map((r) => lower(r.email)));

  const eligible = chats.filter((r) => {
    const email = lower(r.email);
    if (!email.includes("@") || optedOut.has(email)) return false;
    if (campaign === "comeBack") return !r.paid && !!r.preview && !everPaid.has(email);
    return r.paid && r.payment?.method === "card" && r.report_status === "done" && !!r.report && !reviewed.has(r.id);
  });

  // One email per address: the most recent chat
  const byEmail = new Map<string, Row[]>();
  for (const r of eligible) byEmail.set(lower(r.email), [...(byEmail.get(lower(r.email)) ?? []), r]);
  return [...byEmail.entries()]
    .map(([email, rows]) => {
      const r = rows.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      const text = campaign === "comeBack" ? r.preview! : r.report!;
      return {
        chatId: r.id,
        email,
        lang: r.lang,
        country: r.country,
        createdAt: r.created_at,
        names: names(r.participants),
        title: splitReport(text).title,
        accessKey: r.access_key,
        ab: r.ab ?? null,
        preview: r.preview ?? "",
        totalMessages: r.stats?.totalMessages ?? 0,
        others: rows.length - 1,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

const INTL: Record<string, string> = { fr: "fr-FR", en: "en-US", es: "es-ES", it: "it-IT", pt: "pt-BR", de: "de-DE", tr: "tr-TR" };

/** The launch price in the buyer's currency, and what it will be after */
function launchPrice(r: Recipient) {
  const launch = reportLaunchOf(r.country, priceArmOf(parseAb(r.ab)));
  const money = (cents: number) => formatMoney(cents, launch.currency, INTL[r.lang] ?? "en-US");
  return { price: money(launch.amount), was: launch.was > launch.amount ? money(launch.was) : null };
}

export function renderEmail(campaign: CampaignId, r: Recipient, to = r.email) {
  return campaign === "comeBack"
    ? comeBackEmail({ to, chatId: r.chatId, accessKey: r.accessKey, names: r.names, lang: r.lang, preview: r.preview, totalMessages: r.totalMessages, ...launchPrice(r) })
    : reviewEmail({ to, chatId: r.chatId, accessKey: r.accessKey, names: r.names, lang: r.lang, title: r.title });
}

/** Sends to `to` instead of the recipient for a test; real sends go one by one, under Resend's rate limit */
export async function sendCampaignEmail(campaign: CampaignId, r: Recipient, test?: string) {
  const to = test ?? r.email;
  if (campaign === "comeBack") {
    return sendComeBack(
      { to, chatId: r.chatId, accessKey: r.accessKey, names: r.names, lang: r.lang, preview: r.preview, totalMessages: r.totalMessages, ...launchPrice(r) },
      test ? `test-${Date.now()}` : COME_BACK_RUN,
    );
  }
  const sent = await sendReviewRequest({ to, chatId: r.chatId, accessKey: r.accessKey, names: r.names, lang: r.lang, title: r.title, test: !!test });
  // The automatic review request (cron) then never sends them a second one
  if (!test && !sent.error) await db().from("chats").update({ review_requested_at: new Date().toISOString() }).eq("id", r.chatId);
  return sent;
}
