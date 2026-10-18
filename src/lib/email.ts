import "server-only";
import { Resend } from "resend";
import { createHmac } from "node:crypto";
import { messages } from "@/i18n";
import { campaignCopy } from "@/i18n/campaigns";
import { creatorsCopy } from "@/i18n/creators";
import type { CreatorApplication } from "./store";
import { splitReport } from "./report-format";

// Sent from the one real mailbox (support@, redirected to the founder): its Google account carries Rayan's photo in Gmail
const FROM = process.env.RAYAN_EMAIL_FROM ?? "Rayan <support@rayanknows.com>";
/** The one real inbox (OVH redirect to the founder's mailbox): replies land there */
export const SUPPORT_EMAIL = "support@rayanknows.com";

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Link that opens the report on any device and restores the session there */
export function magicLink(chatId: string, accessKey: string, kind: "chat" | "portrait" = "chat") {
  return `${siteUrl()}/api/open?${kind === "portrait" ? "p" : "c"}=${chatId}&k=${accessKey}`;
}

export async function sendReportReady(opts: {
  to: string;
  chatId: string;
  accessKey: string;
  names: string;
  /** Report language: the email is written in it (site languages only, others get English) */
  lang: string;
  followUp?: boolean;
  /** A portrait: chatId is then the portrait's id, names the people it was written from */
  portrait?: boolean;
  /** The report as a PDF, attached so people keep it */
  pdf?: { filename: string; content: Buffer };
}) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const t = messages(opts.lang).email;
  const link = magicLink(opts.chatId, opts.accessKey, opts.portrait ? "portrait" : "chat");
  const subject = opts.portrait ? t.subjectPortrait : opts.followUp ? t.subjectFollowUp : t.subjectReady;
  const title = opts.portrait ? t.titlePortrait : opts.followUp ? t.titleFollowUp : t.titleReady;
  const intro = opts.portrait ? t.introPortrait(opts.names) : t.intro(opts.names);
  const cta = opts.pdf ? t.ctaContinue : t.ctaRead;
  const bold = (text: string) => escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:18px 0 8px">${escapeHtml(title)}</h1>
      <p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 18px">${escapeHtml(intro)}</p>
      ${opts.pdf ? `<p style="font-size:16px;line-height:1.6;color:#111;margin:0 0 22px">${bold(t.pdfAttached)}</p>` : ""}
      <a href="${link}" style="display:block;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(cta)}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:22px 0 0">${escapeHtml(t.linkNote)}<br><br>${escapeHtml(t.question)}<br><br>${escapeHtml(t.addContact)}</p>
    </div>
  </div></body></html>`;
  // Plain-text alternative: HTML-only emails score worse with spam filters
  const text = [
    title,
    "",
    intro,
    opts.pdf ? t.pdfAttached.replace(/\*\*/g, "").replace(/^📎 /, "") : "",
    "",
    `${cta.replace(/ →$/, "")} : ${link}`,
    "",
    t.linkNote,
    "",
    t.addContact,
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

/** A letter from Rayan: his photo, "hello", a few paragraphs (line breaks kept), his name, and one button when there is somewhere to go. Used by his own emails. */
function rayanLetter(o: { hello: string; paragraphs: string[]; signature: string; cta?: string; link?: string; note?: string; unsubscribe: string; unsubscribeLink: string; preheader: string }) {
  const button = o.cta && o.link ? { cta: o.cta, link: o.link } : null;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(o.preheader)}</div>
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <p style="font-size:16px;line-height:1.6;margin:18px 0 12px">${escapeHtml(o.hello)}</p>
      ${o.paragraphs.map((p) => `<p style="font-size:16px;line-height:1.6;color:#222;margin:0 0 14px">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("")}
      <p style="font-family:Georgia,serif;font-style:italic;font-size:20px;margin:6px 0 ${button ? 22 : 0}px">${escapeHtml(o.signature)}</p>
      ${button ? `<a href="${button.link}" style="display:block;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(button.cta)}</a>` : ""}
      ${o.note ? `<p style="font-size:13px;line-height:1.5;color:#888;margin:16px 0 0;text-align:center">${escapeHtml(o.note)}</p>` : ""}
    </div>
    <p style="font-size:12px;color:#999;text-align:center;margin:18px 0 0"><a href="${o.unsubscribeLink}" style="color:#999">${escapeHtml(o.unsubscribe)}</a></p>
  </div></body></html>`;
  const text = [
    o.hello,
    "",
    ...o.paragraphs.flatMap((p) => [p, ""]),
    o.signature,
    "",
    ...(button ? [`${button.cta.replace(/ →$/, "")} : ${button.link}`, ""] : []),
    ...(o.note ? [o.note, ""] : []),
    `${o.unsubscribe} : ${o.unsubscribeLink}`,
  ].join("\n");
  return { html, text };
}

type ReviewInput = { to: string; chatId: string; accessKey: string; names: string; lang: string; title: string; test?: boolean };

/** "Tell me what you think, your next report is 50% off": opens the review page, whose code unlocks on sending */
export function reviewEmail(opts: ReviewInput) {
  const t = campaignCopy(opts.lang).review;
  const link = `${magicLink(opts.chatId, opts.accessKey)}&to=avis`;
  const paragraphs = t.paragraphs({ names: opts.names, title: opts.title });
  const { html, text } = rayanLetter({ ...t, paragraphs, link, unsubscribeLink: unsubscribeUrl(opts.to, opts.lang), preheader: paragraphs[0] });
  return { subject: t.subject, html, text };
}

/** Sent once per paid report (~24 h after the report email, and to past buyers by the founder's campaign) */
export async function sendReviewRequest(opts: ReviewInput) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const { subject, html, text } = reviewEmail(opts);
  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send(
    { from: FROM, to: opts.to, replyTo: SUPPORT_EMAIL, subject, html, text, headers: unsubscribeHeaders(opts.to, opts.lang) },
    // Never twice the same review email for a chat (tests to the founder excepted)
    { idempotencyKey: opts.test ? `review-50-test:${Date.now()}` : `review-50:${opts.chatId}` },
  );
  if (error) console.error("resend review request", error);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}

type ComeBackInput = { to: string; chatId: string; accessKey: string; names: string; lang: string; preview: string; totalMessages: number; price: string; was: string | null };

/** Saw the free preview, never paid: Rayan writes back, out of his therapist's office, with the launch price */
export function comeBackEmail(opts: ComeBackInput) {
  const t = campaignCopy(opts.lang).comeBack;
  const intl = ({ fr: "fr-FR", en: "en-US", es: "es-ES", tr: "tr-TR" } as Record<string, string>)[opts.lang] ?? "en-US";
  const { title } = teaser(opts.preview);
  const paragraphs = t.paragraphs({ names: opts.names, count: opts.totalMessages.toLocaleString(intl), title, price: opts.price, was: opts.was });
  const { html, text } = rayanLetter({ ...t, paragraphs, link: magicLink(opts.chatId, opts.accessKey), unsubscribeLink: unsubscribeUrl(opts.to, opts.lang), preheader: paragraphs[0] });
  return { subject: t.subject(title), html, text };
}

export async function sendComeBack(opts: ComeBackInput, campaign: string) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const { subject, html, text } = comeBackEmail(opts);
  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send(
    { from: FROM, to: opts.to, replyTo: SUPPORT_EMAIL, subject, html, text, headers: unsubscribeHeaders(opts.to, opts.lang) },
    // A retried campaign never sends the same person a second copy
    { idempotencyKey: `${campaign}:${opts.to.toLowerCase()}` },
  );
  if (error) console.error("resend come back", error);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}

type HesitationInput = { to: string; lang: string };

/** Saw the free preview, never paid anything: one question, what made them hesitate, answered by replying (no button) */
export function hesitationEmail(opts: HesitationInput) {
  const t = campaignCopy(opts.lang).hesitation;
  const { html, text } = rayanLetter({ ...t, unsubscribeLink: unsubscribeUrl(opts.to, opts.lang), preheader: t.paragraphs[0] });
  return { subject: t.subject, html, text };
}

export async function sendHesitation(opts: HesitationInput, campaign: string) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const { subject, html, text } = hesitationEmail(opts);
  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send(
    // Replies land in the founder's inbox: that is where the answers come back
    { from: FROM, to: opts.to, replyTo: SUPPORT_EMAIL, subject, html, text, headers: unsubscribeHeaders(opts.to, opts.lang) },
    { idempotencyKey: `${campaign}:${opts.to.toLowerCase()}` },
  );
  if (error) console.error("resend hesitation", error);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}

/** Plain "did Rayan get it right?" email (no promo), ~24 h after the report, linking straight to the review form */
export async function sendPlainReviewRequest(opts: { to: string; chatId: string; accessKey: string; names: string; lang: string }) {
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
    headers: unsubscribeHeaders(opts.to, opts.lang),
  });
  if (error) console.error("resend review request", error);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}

// ---------- marketing emails: one-click unsubscribe (Gmail and Yahoo require it for bulk senders) ----------

function unsubscribeToken(email: string) {
  const secret = process.env.UNSUBSCRIBE_SECRET ?? process.env.SUPABASE_SECRET_KEY ?? "rayan";
  return createHmac("sha256", secret).update(email.toLowerCase()).digest("hex").slice(0, 32);
}

export function checkUnsubscribeToken(email: string, token: string) {
  return token.length === 32 && unsubscribeToken(email) === token;
}

export function unsubscribeUrl(email: string, lang: string) {
  return `${siteUrl()}/api/unsubscribe?e=${encodeURIComponent(email.toLowerCase())}&t=${unsubscribeToken(email)}&l=${lang}`;
}

/** Headers that make Gmail/Yahoo show their own "Unsubscribe" button (and count in our favour) */
export function unsubscribeHeaders(email: string, lang: string) {
  return {
    "List-Unsubscribe": `<${unsubscribeUrl(email, lang)}>, <mailto:${SUPPORT_EMAIL}?subject=stop>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

/** The opening of a preview, cut on a word, for the nudge email */
function teaser(preview: string, max = 230) {
  const { title, intro, chapters } = splitReport(preview);
  const first =
    (intro + "\n\n" + (chapters[0]?.text ?? ""))
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .find((p) => p && !p.startsWith(">") && !p.startsWith("#")) ?? "";
  const plain = first.replace(/[*_`>]/g, "").replace(/\s+/g, " ").trim();
  const cut = plain.length > max ? `${plain.slice(0, plain.lastIndexOf(" ", max))}…` : plain;
  return { title, cut };
}

type NudgeInput = {
  to: string;
  chatId: string;
  accessKey: string;
  names: string;
  lang: string;
  preview: string;
  totalMessages: number;
};

/** Saw the free preview but didn't buy: one email, a while later, that makes them want the rest */
export async function sendPreviewNudge(opts: NudgeInput) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const { subject, html, text } = nudgeEmail(opts);
  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM,
    to: opts.to,
    replyTo: SUPPORT_EMAIL,
    subject,
    html,
    text,
    headers: unsubscribeHeaders(opts.to, opts.lang),
  });
  if (error) console.error("resend nudge", error);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}

export function nudgeEmail(opts: NudgeInput) {
  const t = messages(opts.lang).nudgeEmail;
  const intl = ({ fr: "fr-FR", en: "en-US", es: "es-ES", it: "it-IT", pt: "pt-BR", de: "de-DE", tr: "tr-TR" } as Record<string, string>)[opts.lang] ?? "en-US";
  const count = opts.totalMessages.toLocaleString(intl);
  const link = magicLink(opts.chatId, opts.accessKey);
  const { title, cut } = teaser(opts.preview);
  const unsub = unsubscribeUrl(opts.to, opts.lang);
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(cut.slice(0, 120))}</div>
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <p style="font-size:12px;font-weight:700;letter-spacing:2px;color:#ff5a1f;margin:18px 0 6px">${escapeHtml(t.kicker)} · ${escapeHtml(opts.names)}</p>
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;line-height:1.15;margin:0 0 14px">${escapeHtml(title)}</h1>
      <p style="font-size:16px;line-height:1.6;color:#333;margin:0 0 4px">${escapeHtml(cut)}</p>
      <div style="height:28px;background:linear-gradient(#fff0,#fff);margin-top:-28px"></div>
      <p style="font-size:16px;line-height:1.6;color:#444;margin:18px 0 12px">${escapeHtml(t.lead(count))}</p>
      ${t.points.map((pt) => `<p style="font-size:15px;line-height:1.5;margin:0 0 8px">✓&nbsp; ${escapeHtml(pt)}</p>`).join("")}
      <a href="${link}" style="display:block;margin-top:22px;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(t.cta)}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:16px 0 0;text-align:center">${escapeHtml(t.note)}</p>
    </div>
    <p style="font-size:12px;color:#999;text-align:center;margin:18px 0 0"><a href="${unsub}" style="color:#999">${escapeHtml(t.unsubscribe)}</a></p>
  </div></body></html>`;
  const text = [title, "", cut, "", t.lead(count), ...t.points.map((pt) => `- ${pt}`), "", `${t.cta.replace(/ →$/, "")} : ${link}`, "", t.note, "", `${t.unsubscribe} : ${unsub}`].join("\n");
  return { subject: t.subject(opts.names), html, text };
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

// ---------- creator program ----------

/** "Got your application" to the applicant (in the page's language) + a heads-up to the founder. Never throws. */
export async function sendCreatorApplicationEmails(a: CreatorApplication, again: boolean) {
  if (!process.env.RESEND_API_KEY || process.env.NODE_ENV !== "production") return console.warn("creator application", a.email, a.firstName);
  const resend = new Resend(process.env.RESEND_API_KEY);
  const t = creatorsCopy(a.lang).email;
  const start = `${siteUrl()}/${a.lang}/start`;
  const paragraphs = t.body.split("\n\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:18px 0 8px">${escapeHtml(t.title(a.firstName))}</h1>
      ${paragraphs.map((p) => `<p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 16px">${escapeHtml(p)}</p>`).join("")}
      <a href="${start}" style="display:block;margin-top:8px;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(t.cta)}</a>
      <p style="font-size:14px;color:#888;margin:22px 0 0">${escapeHtml(t.sign)}</p>
    </div>
  </div></body></html>`;
  const text = [t.title(a.firstName), "", ...paragraphs.flatMap((p) => [p, ""]), `${t.cta} : ${start}`, "", t.sign].join("\n");

  const handles = [a.tiktok && `TikTok : https://www.tiktok.com/@${a.tiktok}`, a.instagram && `Instagram : https://www.instagram.com/${a.instagram}`].filter(Boolean);
  const founder = [
    `${a.firstName} <${a.email}>${again ? " (a déjà postulé, candidature mise à jour)" : ""}`,
    `WhatsApp : ${a.whatsapp ? `https://wa.me/${a.whatsapp.slice(1)}` : "—"}`,
    `Pays : ${a.country ?? "—"}${a.ipCountry ? ` (connexion depuis ${a.ipCountry})` : ""} · Langues : ${a.languages.join(", ")} · Abonnés : ${a.followers ?? "—"}`,
    ...handles,
    `Vidéo : ${a.videoUrl ?? "—"}`,
    "",
    a.pitch,
    "",
    `Trier les candidatures : ${siteUrl()}/admin/creators`,
  ].join("\n");

  try {
    const sends: Promise<unknown>[] = [
      resend.emails.send({ from: FROM, to: SUPPORT_EMAIL, replyTo: a.email, subject: `🎬 Candidature créateur : ${a.firstName} (${a.country ?? "?"})`, text: founder }),
    ];
    if (!again) sends.push(resend.emails.send({ from: FROM, to: a.email, replyTo: SUPPORT_EMAIL, subject: t.subject, html, text }));
    await Promise.all(sends);
  } catch (error) {
    console.error("creator application emails", error);
  }
}

/** "Send me the link to come back": asked for while Meta prepares an Instagram export. Never marketing. */
export async function sendComeBackLink(opts: { to: string; lang: string; query: string }) {
  if (!process.env.RESEND_API_KEY) return { error: "RESEND_API_KEY manquante" };
  const t = messages(opts.lang).comeBackEmail;
  const link = `${siteUrl()}/${opts.lang}/start?${opts.query ? `${opts.query}&` : ""}from=comeback`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;line-height:1.15;margin:18px 0 10px">${escapeHtml(t.title)}</h1>
      ${t.text.map((p) => `<p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 14px">${escapeHtml(p)}</p>`).join("")}
      <a href="${link}" style="display:block;margin-top:10px;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(t.cta)}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:16px 0 0;text-align:center">${escapeHtml(t.note)}</p>
    </div>
  </div></body></html>`;
  const text = [t.title, "", ...t.text.flatMap((p) => [p, ""]), `${t.cta.replace(/ →$/, "")} : ${link}`, "", t.note].join("\n");
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from: FROM, to: opts.to, replyTo: SUPPORT_EMAIL, subject: t.subject, html, text });
  if (error) console.error("resend comeback", error);
  return { error: error ? `${error.name}: ${error.message}` : null };
}

/**
 * The Joker emails: "launch" to past buyers when the Joker came out, "reminder" a few hours after a
 * report whose free Joker wasn't used (api/cron/review-requests). Both open the Joker under the report.
 */
export function jokerEmail(opts: { kind: "launch" | "reminder"; to: string; chatId: string; accessKey: string; names: string; lang: string }) {
  const t = messages(opts.lang).jokerEmail;
  const link = `${magicLink(opts.chatId, opts.accessKey)}&to=joker`;
  const unsub = unsubscribeUrl(opts.to, opts.lang);
  const launch = opts.kind === "launch";
  const title = launch ? t.launchTitle : t.reminderTitle;
  const paragraphs = launch ? t.launchText(opts.names) : t.reminderText(opts.names);
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(paragraphs[0].slice(0, 120))}</div>
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${siteUrl()}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;line-height:1.15;margin:18px 0 12px">${escapeHtml(title)}</h1>
      ${paragraphs.map((p) => `<p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 14px">${escapeHtml(p)}</p>`).join("")}
      <div style="background:#111;border-radius:16px;padding:14px 16px;margin:6px 0 18px">
        <p style="margin:0;color:#fff;font-size:15px;line-height:1.5">💬 ${escapeHtml(messages(opts.lang).joker.replyTitleGroup)}</p>
        <p style="margin:6px 0 0;color:#fff;font-size:15px;line-height:1.5">✍️ ${escapeHtml(messages(opts.lang).joker.sendTitle)}</p>
      </div>
      <a href="${link}" style="display:block;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${escapeHtml(t.cta)}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:16px 0 0;text-align:center">${escapeHtml(t.note)}</p>
    </div>
    <p style="font-size:12px;color:#999;text-align:center;margin:18px 0 0"><a href="${unsub}" style="color:#999">${escapeHtml(t.unsubscribe)}</a></p>
  </div></body></html>`;
  const text = [title, "", ...paragraphs.flatMap((p) => [p, ""]), `${t.cta.replace(/ →$/, "")} : ${link}`, "", t.note, "", `${t.unsubscribe} : ${unsub}`].join("\n");
  return { subject: launch ? t.launchSubject : t.reminderSubject(opts.names), html, text };
}

export async function sendJokerEmail(opts: Parameters<typeof jokerEmail>[0]) {
  if (!process.env.RESEND_API_KEY) return { id: null, error: "RESEND_API_KEY manquante" };
  const { subject, html, text } = jokerEmail(opts);
  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: FROM,
    to: opts.to,
    replyTo: SUPPORT_EMAIL,
    subject,
    html,
    text,
    headers: unsubscribeHeaders(opts.to, opts.lang),
  });
  if (error) console.error("resend joker", opts.kind, error);
  return { id: data?.id ?? null, error: error ? `${error.name}: ${error.message}` : null };
}
