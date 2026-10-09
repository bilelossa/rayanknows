import { sendJokerEmail, sendPlainReviewRequest, sendPreviewNudge, sendReviewRequest } from "@/lib/email";
import { listJokerNudgeCandidates, markJokerNudged } from "@/lib/joker/store";
import { REVIEW_PROMO_ACTIVE } from "@/lib/promo";
import { splitReport } from "@/lib/report-format";
import { isOptedOut, listNudgeCandidates, listReviewRequestCandidates, markNudged, markReviewRequested, nudgeBlocked } from "@/lib/store";

// Vercel Cron, every hour (vercel.json). Follow-up emails, each sent at most once:
//  - Joker reminder: report emailed 3-48 h ago, its free Joker still unused
//  - preview nudge: saw the free preview 1-48 h ago and didn't buy
//  - review request: got the report email 24-72 h ago (while the review promo is on, src/lib/promo.ts: their review unlocks -50 % on the next report)
// Nobody who unsubscribed gets either. Vercel signs the call with CRON_SECRET; anyone else gets a 401.
export const maxDuration = 120;

const names = (participants: Record<string, string>) => Object.keys(participants).slice(0, 3).join(" & ");
/** "ta conv avec Yanis": the others, never the reader */
const others = (r: { participants: Record<string, string>; uploaderAlias: string | null }) =>
  Object.entries(r.participants)
    .filter(([alias]) => alias !== r.uploaderAlias)
    .slice(0, 3)
    .map(([, name]) => name)
    .join(" & ");

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const now = new Date();

  let nudged = 0;
  // A failure here (e.g. a column missing before the SQL migration) must not stop the review requests
  const candidates = await listNudgeCandidates(now).catch((error) => {
    console.error("nudges", error);
    return [];
  });
  for (const record of candidates) {
    const email = record.email!;
    // Marked first: a failed send is never retried, so nobody gets two of these
    await markNudged([record.id], now);
    if ((await isOptedOut(email)) || (await nudgeBlocked(email, record.id))) continue;
    const sent = await sendPreviewNudge({
      to: email,
      chatId: record.id,
      accessKey: record.accessKey,
      names: names(record.participants),
      lang: record.lang,
      preview: record.preview!,
      totalMessages: record.stats.totalMessages,
    });
    if (!sent.error) nudged++;
  }

  let reviews = 0;
  for (const record of await listReviewRequestCandidates(now)) {
    await markReviewRequested(record.id, now);
    if (await isOptedOut(record.email!)) continue;
    const send = REVIEW_PROMO_ACTIVE ? sendReviewRequest : sendPlainReviewRequest;
    const sent = await send({
      to: record.email!,
      chatId: record.id,
      accessKey: record.accessKey,
      names: names(record.participants),
      lang: record.lang,
      title: splitReport(record.report ?? "").title,
    });
    if (!sent.error) reviews++;
  }
  // The Joker reminder: 3 to 48 h after the report email, only if its free Joker is still unused
  let jokers = 0;
  const jokerCandidates = await listJokerNudgeCandidates(now).catch((error) => {
    console.error("joker nudges", error);
    return [];
  });
  for (const record of jokerCandidates) {
    const email = record.email!;
    await markJokerNudged(record.id, now);
    if (await isOptedOut(email)) continue;
    const sent = await sendJokerEmail({ kind: "reminder", to: email, chatId: record.id, accessKey: record.accessKey, names: others(record), lang: record.lang });
    if (!sent.error) jokers++;
  }

  return Response.json({ nudged, reviews, jokers });
}
