import { sendReviewRequest } from "@/lib/email";
import { listReviewRequestCandidates, markReviewRequested } from "@/lib/store";

// Vercel Cron, every hour (vercel.json): asks for a review ~24 h after each report, once.
// Vercel signs the call with CRON_SECRET; anyone else gets a 401.
export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });

  const now = new Date();
  const candidates = await listReviewRequestCandidates(now);
  let sent = 0;
  for (const record of candidates) {
    // Marked first: a failed send is not retried, so nobody ever gets two of these
    await markReviewRequested(record.id, now);
    const result = await sendReviewRequest({
      to: record.email!,
      chatId: record.id,
      accessKey: record.accessKey,
      names: Object.keys(record.participants).slice(0, 3).join(" & "),
      lang: record.lang,
    });
    if (!result.error) sent++;
  }
  return Response.json({ candidates: candidates.length, sent });
}
