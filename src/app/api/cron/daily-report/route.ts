import { Resend } from "resend";
import { buildDailyReport, dailyReportSubject, dailyReportText } from "@/lib/daily-report";
import { SUPPORT_EMAIL, siteUrl } from "@/lib/email";

// Vercel Cron, every morning (vercel.json): the last 24 h of visitors, sales and problems, to the founder.
export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const report = await buildDailyReport(new Date(Date.now() - 24 * 3600_000));
  const text = `${dailyReportText(report)}\n\nTableau de bord : ${siteUrl()}/admin`;
  if (process.env.RESEND_API_KEY) {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.RAYAN_EMAIL_FROM ?? "Rayan <support@rayanknows.com>",
      to: SUPPORT_EMAIL,
      subject: dailyReportSubject(report),
      text,
    });
    if (error) console.error("daily report email", error);
  }
  return Response.json({ ok: true, issues: report.issueCount, sales: report.funnel.sales });
}
