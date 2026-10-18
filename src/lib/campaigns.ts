import "server-only";
import { createHash } from "node:crypto";
import { parseAb, priceArmOf } from "./ab";
import { comeBackEmail, hesitationEmail, reviewEmail, sendComeBack, sendHesitation, sendReviewRequest } from "./email";
import { formatMoney, reportLaunchOf } from "./pricing";
import { splitReport } from "./report-format";
import { db } from "./store";

// The founder's email campaigns, sent from /admin/campaigns after he has seen the list and the emails:
//  - "hesitation": everyone who saw a free preview (chat or portrait) with their email and never paid anything, not
//    even with a code: one question, what made them hesitate, answered by replying to the email
//  - "comeBack": everyone who saw a free preview with their email and never paid anything, one email each
//  - "review": every real card buyer who hasn't reviewed yet: their review against -50 % on the next report
// Nobody who unsubscribed, no test address, nobody unticked by the founder, never twice (Resend idempotency keys,
// which last 24 h; the hesitation campaign also keeps who got it, so it can go out in several sends).

export type CampaignId = "hesitation" | "comeBack" | "review";
/** Changing this lets the same campaign be sent again one day (new idempotency keys) */
export const COME_BACK_RUN = "come-back-2026-10";
export const HESITATION_RUN = "hesitation-2026-10";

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
  owner_session?: string | null;
};

type PortraitRow = Pick<Row, "id" | "created_at" | "email" | "lang" | "country" | "preview" | "paid" | "payment" | "access_key">;
const portraitRow = (p: PortraitRow): Row => ({ ...p, participants: {}, stats: {}, report: null, report_status: "", ab: null });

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

// Who already got a campaign email: one tiny file per address (a hash, not the address) in the private bucket
const SENT_BUCKET = "chats";
const sentKey = (run: string, email: string) => `campaign-sends/${run}/${createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32)}`;

async function sentTo(run: string): Promise<Set<string>> {
  const out = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db().storage.from(SENT_BUCKET).list(`campaign-sends/${run}`, { limit: 1000, offset });
    if (error) throw error;
    for (const file of data ?? []) out.add(`campaign-sends/${run}/${file.name}`);
    if (!data || data.length < 1000) return out;
  }
}

async function markSent(run: string, email: string) {
  const { error } = await db().storage.from(SENT_BUCKET).upload(sentKey(run, email), new Blob([new Date().toISOString()], { type: "text/plain" }), { upsert: true });
  if (error) console.error("campaign mark sent", run, error);
}

/** Creators' kit chats and the founder's test addresses */
const isTest = (r: Row, email: string) => r.owner_session === "creator-kit" || email.endsWith("@example.com") || email.endsWith("@rayanknows.com");

export async function listRecipients(campaign: CampaignId): Promise<Recipient[]> {
  const [chats, portraits, optouts, reviews, sent] = await Promise.all([
    all<Row>("chats", "id,created_at,email,lang,country,participants,stats,preview,report,report_status,paid,payment,access_key,ab,owner_session"),
    all<PortraitRow>("portraits", "id,created_at,email,lang,country,preview,paid,payment,access_key"),
    all<{ email: string }>("email_optouts", "email"),
    all<{ chat_id: string | null }>("reviews", "chat_id"),
    campaign === "hesitation" ? sentTo(HESITATION_RUN) : Promise.resolve(new Set<string>()),
  ]);
  const lower = (e: string | null) => e?.trim().toLowerCase() ?? "";
  const optedOut = new Set(optouts.map((o) => lower(o.email)));
  const reviewed = new Set(reviews.map((r) => r.chat_id));
  // Anyone who ever got anything paid (card, code or test), on a chat or a portrait, is not a "never paid" person
  const everPaid = new Set([...chats, ...portraits].filter((r) => (r.paid || r.payment) && r.email).map((r) => lower(r.email)));
  // The hesitation question also goes to people who only tried the portrait
  const rows = campaign === "hesitation" ? [...chats, ...portraits.map(portraitRow)] : chats;

  const eligible = rows.filter((r) => {
    const email = lower(r.email);
    if (!email.includes("@") || optedOut.has(email) || isTest(r, email)) return false;
    if (campaign === "hesitation") return !r.paid && !!r.preview && !everPaid.has(email) && !sent.has(sentKey(HESITATION_RUN, email));
    if (campaign === "comeBack") return !r.paid && !!r.preview && !everPaid.has(email);
    return r.paid && r.payment?.method === "card" && r.report_status === "done" && !!r.report && !reviewed.has(r.id);
  });

  // One email per address: the most recent chat
  const byEmail = new Map<string, Row[]>();
  for (const r of eligible) byEmail.set(lower(r.email), [...(byEmail.get(lower(r.email)) ?? []), r]);
  return [...byEmail.entries()]
    .map(([email, rows]) => {
      const r = rows.sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      const text = campaign === "review" ? r.report! : r.preview!;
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
  if (campaign === "hesitation") return hesitationEmail({ to, lang: r.lang });
  return campaign === "comeBack"
    ? comeBackEmail({ to, chatId: r.chatId, accessKey: r.accessKey, names: r.names, lang: r.lang, preview: r.preview, totalMessages: r.totalMessages, ...launchPrice(r) })
    : reviewEmail({ to, chatId: r.chatId, accessKey: r.accessKey, names: r.names, lang: r.lang, title: r.title });
}

/** Sends to `to` instead of the recipient for a test; real sends go one by one, under Resend's rate limit */
export async function sendCampaignEmail(campaign: CampaignId, r: Recipient, test?: string) {
  const to = test ?? r.email;
  if (campaign === "hesitation") {
    const sent = await sendHesitation({ to, lang: r.lang }, test ? `test-${Date.now()}` : HESITATION_RUN);
    // Left out of the list from now on: a later send (the most recent previews) never reaches them twice
    if (!test && !sent.error) await markSent(HESITATION_RUN, r.email);
    return sent;
  }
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
