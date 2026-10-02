import "server-only";
import { Resend } from "resend";
import { messages } from "@/i18n";

// Sent from the one real mailbox (support@, redirected to the founder): its Google account carries Rayan's photo in Gmail
const FROM = process.env.RAYAN_EMAIL_FROM ?? "Rayan <support@rayanknows.com>";
/** The one real inbox (OVH redirect to the founder's mailbox): replies land there */
export const SUPPORT_EMAIL = "support@rayanknows.com";

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Link that opens the report on any device and restores the session there */
export function magicLink(chatId: string, accessKey: string) {
  return `${siteUrl()}/api/open?c=${chatId}&k=${accessKey}`;
}

export async function sendReportReady(opts: {
  to: string;
  chatId: string;
  accessKey: string;
  names: string;
  /** Report language: the email is written in it (site languages only, others get English) */
  lang: string;
  followUp?: boolean;
  /** The report as a PDF, attached so people keep it */
  pdf?: { filename: string; content: Buffer };
}) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const t = messages(opts.lang).email;
  const link = magicLink(opts.chatId, opts.accessKey);
  const subject = opts.followUp ? t.subjectFollowUp : t.subjectReady;
  const title = opts.followUp ? t.titleFollowUp : t.titleReady;
  const cta = opts.pdf ? t.ctaContinue : t.ctaRead;
  const bold = (text: string) => escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:18px 0 8px">${escapeHtml(title)}</h1>
      <p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 18px">${escapeHtml(t.intro(opts.names))}</p>
      ${opts.pdf ? `<p style="font-size:16px;line-height:1.6;color:#111;margin:0 0 22px">${bold(t.pdfAttached)}</p>` : ""}
      <a href="${link}" style="display:block;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(cta)}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:22px 0 0">${escapeHtml(t.linkNote)}<br><br>${escapeHtml(t.question)}</p>
    </div>
  </div></body></html>`;
  // Plain-text alternative: HTML-only emails score worse with spam filters
  const text = [
    title,
    "",
    t.intro(opts.names),
    opts.pdf ? t.pdfAttached.replace(/\*\*/g, "").replace(/^📎 /, "") : "",
    "",
    `${cta.replace(/ →$/, "")} : ${link}`,
    "",
    t.linkNote,
    "",
    "Rayan · rayanknows.com",
  ].join("\n");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: FROM,
    to: opts.to,
    replyTo: SUPPORT_EMAIL,
    subject,
    html,
    text,
    attachments: opts.pdf ? [{ filename: opts.pdf.filename, content: opts.pdf.content }] : undefined,
  });
  if (error) console.error("resend", error);
  else console.log("resend sent", data?.id);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

/** One-time "did Rayan get it right?" email, ~24 h after the report, linking straight to the review form */
export async function sendReviewRequest(opts: { to: string; chatId: string; accessKey: string; names: string; lang: string }) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const t = messages(opts.lang).reviewEmail;
  const link = `${magicLink(opts.chatId, opts.accessKey)}&to=review`;
  const stars = [1, 2, 3, 4, 5].map(() => "★").join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:18px 0 8px">${escapeHtml(t.title)}</h1>
      <p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 18px">${escapeHtml(t.body(opts.names))}</p>
      <p style="font-size:34px;letter-spacing:6px;color:#f5a623;margin:0 0 18px;text-align:center">${stars}</p>
      <a href="${link}" style="display:block;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(t.cta)}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:22px 0 0">${escapeHtml(t.once)}</p>
    </div>
  </div></body></html>`;
  const text = [t.title, "", t.body(opts.names), "", `${t.cta.replace(/ →$/, "")} : ${link}`, "", t.once, "", "Rayan · rayanknows.com"].join("\n");
  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM,
    to: opts.to,
    replyTo: SUPPORT_EMAIL,
    subject: t.subject,
    html,
    text,
  });
  if (error) console.error("resend review request", error);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}

/** Tells the founder something went wrong (failed report, email not sent). Never throws. */
export async function sendAlert(subject: string, details: string) {
  try {
    if (!process.env.RESEND_API_KEY || process.env.NODE_ENV !== "production") return console.warn("alert", subject, details);
    await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: FROM,
      to: SUPPORT_EMAIL,
      subject: `⚠️ ${subject}`,
      text: `${details}\n\nTableau de bord : ${siteUrl()}/admin`,
    });
  } catch (error) {
    console.error("sendAlert", error);
  }
}
