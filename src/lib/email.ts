import "server-only";
import { Resend } from "resend";

const FROM = process.env.RAYAN_EMAIL_FROM ?? "Rayan <rayan@rayanknows.com>";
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
  followUp?: boolean;
  /** The report as a PDF, attached so people keep it */
  pdf?: { filename: string; content: Buffer };
}) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const link = magicLink(opts.chatId, opts.accessKey);
  const subject = opts.followUp ? "Rayan a creusé ta question" : "Rayan a fini de lire votre conversation";
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:18px 0 8px">${opts.followUp ? "Ton nouveau rapport est prêt." : "Ton rapport est prêt."}</h1>
      <p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 18px">${escapeHtml(opts.names)} · Rayan a tout lu, et il a des choses à te dire.</p>
      ${opts.pdf ? `<p style="font-size:16px;line-height:1.6;color:#111;margin:0 0 22px">📎 Ton rapport est <b>en pièce jointe</b>, en PDF : garde-le, il est à toi.</p>` : ""}
      <a href="${link}" style="display:block;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${opts.pdf ? "Continuer l'analyse avec Rayan →" : "Lire mon rapport →"}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:22px 0 0">Ce lien ouvre ton espace sur n'importe quel appareil, pour relire tes rapports ou demander à Rayan d'aller plus loin. Ne le transfère pas : il donne accès à tes conversations.<br><br>Une question ? Réponds simplement à cet e-mail.</p>
    </div>
  </div></body></html>`;
  // Plain-text alternative: HTML-only emails score worse with spam filters
  const text = [
    opts.followUp ? "Ton nouveau rapport est prêt." : "Ton rapport est prêt.",
    "",
    `${opts.names} · Rayan a tout lu, et il a des choses à te dire.`,
    opts.pdf ? "Ton rapport est en pièce jointe, en PDF : garde-le, il est à toi." : "",
    "",
    `${opts.pdf ? "Continuer l'analyse avec Rayan" : "Lire mon rapport"} : ${link}`,
    "",
    "Ce lien ouvre ton espace sur n'importe quel appareil. Ne le transfère pas : il donne accès à tes conversations.",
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
