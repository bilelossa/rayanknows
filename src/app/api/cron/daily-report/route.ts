import { buildDailyReport, dailyReportTelegram } from "@/lib/daily-report";
import { sendTelegram } from "@/lib/telegram";

// Vercel Cron (vercel.json, UTC): the day's recap on the founder's Telegram at 23:30 Paris time.
// Scheduled at 21:30 and 22:30 UTC (summer and winter time); only the run that falls at 23:xx in Paris sends.
// ?force=1 (with the cron secret) sends right away, for a test.
export const maxDuration = 120;

const PARIS = "Europe/Paris";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: PARIS, hour: "2-digit", hour12: false }).format(now));
  if (hour !== 23 && !new URL(request.url).searchParams.has("force")) return Response.json({ skipped: `Paris ${hour}h` });

  // The Paris day so far: from local midnight
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: PARIS, hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(now).map((p) => [p.type, p.value]));
  const since = new Date(now.getTime() - (Number(parts.hour) * 60 + Number(parts.minute)) * 60_000);
  since.setSeconds(0, 0);
  const report = await buildDailyReport(since);
  const day = now.toLocaleDateString("fr-FR", { timeZone: PARIS, weekday: "long", day: "numeric", month: "long" });
  const sent = await sendTelegram(dailyReportTelegram(report, day));
  return Response.json({ ok: sent.ok, error: sent.error, issues: report.issueCount, sales: report.funnel.sales });
}
