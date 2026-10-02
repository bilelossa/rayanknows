// One-off announcement: "Rayan now reads Instagram DMs", to everyone who left an email.
//   npx tsx --env-file=.env.local scripts/announce-instagram.mts --preview out.html   (writes the French email, sends nothing)
//   npx tsx --env-file=.env.local scripts/announce-instagram.mts --list               (recipients, sends nothing)
//   npx tsx --env-file=.env.local scripts/announce-instagram.mts --to someone@x.com   (one test email)
//   npx tsx --env-file=.env.local scripts/announce-instagram.mts --send-all           (the real send)
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { Resend } from "resend";

const SITE = "https://rayanknows.com";
const FROM = "Rayan <support@rayanknows.com>";
const SUPPORT = "support@rayanknows.com";

const COPY = {
  fr: {
    subject: "Nouveau : Rayan lit aussi tes DM Instagram 📸",
    preheader: "Le crush, l'ex, le groupe des potes… maintenant sur Instagram aussi.",
    title: "Rayan lit maintenant tes DM Instagram.",
    intro:
      "Tu nous as déjà fait lire une conversation. Bonne nouvelle : Rayan sait maintenant lire tes messages Instagram aussi. Le crush qui ne répond qu'en story, l'ex qui like à 2h du matin, le groupe des potes… tout y passe.",
    stepsTitle: "Comment ça marche",
    steps: [
      "Demande l'export de tes messages à Instagram : 2 minutes, depuis ton téléphone.",
      "Dépose le fichier sur Rayan et choisis la conversation.",
      "L'aperçu est gratuit, comme d'habitude.",
    ],
    cta: "Essayer avec Instagram →",
    footer: "Tu reçois cet e-mail parce que tu as utilisé Rayan. Tu ne veux plus en recevoir ? Réponds simplement « stop ».",
  },
  en: {
    subject: "New: Rayan now reads your Instagram DMs 📸",
    preheader: "The crush, the ex, the group chat… now on Instagram too.",
    title: "Rayan now reads your Instagram DMs.",
    intro:
      "You've already had Rayan read one of your chats. Good news: he can now read your Instagram messages too. The crush who only replies to stories, the ex who likes your posts at 2am, the group chat… nothing escapes him.",
    stepsTitle: "How it works",
    steps: ["Ask Instagram for an export of your messages: 2 minutes, from your phone.", "Drop the file on Rayan and pick the chat.", "The preview is free, as always."],
    cta: "Try it with Instagram →",
    footer: "You're getting this email because you used Rayan. Don't want these? Just reply \"stop\".",
  },
};
type Lang = keyof typeof COPY;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function render(lang: Lang) {
  const t = COPY[lang];
  const link = `${SITE}/${lang}/start?utm_source=email&utm_medium=announce&utm_campaign=instagram`;
  const ig = `<span style="display:inline-block;width:44px;height:44px;border-radius:12px;background:radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285AEB 90%);text-align:center;line-height:44px;font-size:24px">📸</span>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="display:none;max-height:0;overflow:hidden">${esc(t.preheader)}</div>
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <div><img src="${SITE}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%;vertical-align:middle"> <span style="vertical-align:middle;margin-left:6px">${ig}</span></div>
      <p style="display:inline-block;margin:18px 0 0;padding:6px 12px;border-radius:999px;background:linear-gradient(90deg,#f9a03f,#e1306c,#833ab4);color:#fff;font-size:13px;font-weight:600">${lang === "fr" ? "Nouveau" : "New"}</p>
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;line-height:1.15;margin:12px 0 10px">${esc(t.title)}</h1>
      <p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 22px">${esc(t.intro)}</p>
      <p style="font-size:13px;font-weight:600;letter-spacing:2px;color:#ff5a1f;margin:0 0 10px">${esc(t.stepsTitle.toUpperCase())}</p>
      ${t.steps
        .map(
          (s, i) =>
            `<p style="font-size:16px;line-height:1.5;margin:0 0 10px"><span style="display:inline-block;width:26px;height:26px;border-radius:50%;background:#111;color:#fff;text-align:center;line-height:26px;font-size:13px;font-weight:700;margin-right:8px">${i + 1}</span>${esc(s)}</p>`,
        )
        .join("")}
      <a href="${link}" style="display:block;margin-top:22px;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${esc(t.cta)}</a>
      <p style="font-size:12px;line-height:1.5;color:#999;margin:22px 0 0">${esc(t.footer)}</p>
    </div>
  </div></body></html>`;
  const text = [t.title, "", t.intro, "", t.stepsTitle, ...t.steps.map((s, i) => `${i + 1}. ${s}`), "", `${t.cta.replace(/ →$/, "")} : ${link}`, "", t.footer, "", "Rayan · rayanknows.com"].join("\n");
  return { subject: t.subject, html, text };
}

async function recipients() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SECRET_KEY!;
  const res = await fetch(`${url}/rest/v1/chats?select=email,lang,created_at&email=not.is.null&order=created_at.desc&limit=10000`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  const rows = (await res.json()) as { email: string; lang: string }[];
  const latest = new Map<string, Lang>();
  for (const r of rows) {
    const e = r.email.trim().toLowerCase();
    if (!latest.has(e) && !/@(resend\.dev|example\.com)$/.test(e)) latest.set(e, r.lang === "fr" ? "fr" : "en");
  }
  return [...latest];
}

const { values } = parseArgs({ options: { preview: { type: "string" }, list: { type: "boolean" }, to: { type: "string" }, "send-all": { type: "boolean" } } });
const resend = new Resend(process.env.RESEND_API_KEY);
const send = async (to: string, lang: Lang) => {
  const m = render(lang);
  const { data, error } = await resend.emails.send({
    from: FROM,
    to,
    replyTo: SUPPORT,
    subject: m.subject,
    html: m.html,
    text: m.text,
    headers: { "List-Unsubscribe": `<mailto:${SUPPORT}?subject=stop>` },
  });
  console.log(to.replace(/(.{2}).*@/, "$1…@"), lang, error ? `ERROR ${error.message}` : `ok ${data?.id}`);
};

if (values.preview) {
  await writeFile(values.preview, render("fr").html);
  console.log("preview written", values.preview);
} else if (values.list) {
  const list = await recipients();
  console.log(list.length, "recipients:", list.map(([e, l]) => `${e.replace(/(.{2}).*@/, "$1…@")} (${l})`).join(", "));
} else if (values.to) {
  await send(values.to, "fr");
} else if (values["send-all"]) {
  for (const [email, lang] of await recipients()) {
    await send(email, lang);
    await new Promise((r) => setTimeout(r, 600));
  }
} else {
  console.log("Use --preview <file>, --list, --to <email> or --send-all");
}
