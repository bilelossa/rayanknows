// One-off announcement: "Ton portrait", one report on 2 to 5 of your chats at once, to everyone who left an email.
// Card buyers of a report get a line saying its price comes off the portrait.
//   npx tsx --env-file=.env.local scripts/announce-portrait.mts --preview out.html   (both French versions, sends nothing)
//   npx tsx --env-file=.env.local scripts/announce-portrait.mts --list               (recipients, sends nothing)
//   npx tsx --env-file=.env.local scripts/announce-portrait.mts --to someone@x.com [--buyer]   (one test email)
//   npx tsx --env-file=.env.local scripts/announce-portrait.mts --send-all           (the real send)
import { createHmac } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { Resend } from "resend";

const SITE = "https://rayanknows.com";
const FROM = "Rayan <support@rayanknows.com>";
const SUPPORT = "support@rayanknows.com";

const COPY = {
  fr: {
    subject: "Nouveau : toutes tes convs d'un coup, un seul rapport sur toi",
    preheader: "Ta mère, ton crush, tes potes : Rayan les lit ensemble et te dit qui tu es vraiment.",
    badge: "Nouveau",
    title: "Ton portrait : toutes tes convs d'un coup.",
    intro:
      "Jusqu'ici, Rayan lisait une conversation à la fois. Maintenant, tu peux lui en donner 2 à 5 en même temps : ta mère, ton crush, ton meilleur pote, ton ex… Et il écrit un seul rapport. Pas sur eux : sur toi.",
    pointsTitle: "Ce qu'il te dit",
    points: ["Tes visages : qui tu deviens avec chacun.", "Tes constantes : ce que tu fais partout, sans le voir.", "Tes contradictions, et le schéma que tu rejoues."],
    buyer: "Tu as déjà acheté un rapport : son prix est déduit de ton portrait au paiement (avec la même adresse e-mail).",
    cta: "Commencer mon portrait →",
    note: "WhatsApp ou Instagram · l'aperçu est gratuit",
    unsubscribe: "Ne plus recevoir ces e-mails",
  },
  en: {
    subject: "New: all your chats at once, one report about you",
    preheader: "Your mom, your crush, your friends: Rayan reads them together and tells you who you really are.",
    badge: "New",
    title: "Your portrait: all your chats at once.",
    intro:
      "Until now, Rayan read one conversation at a time. Now you can give him 2 to 5 at once: your mom, your crush, your best friend, your ex… And he writes one single report. Not about them: about you.",
    pointsTitle: "What he tells you",
    points: ["Your faces: who you become with each of them.", "Your constants: what you do everywhere without seeing it.", "Your contradictions, and the pattern you keep replaying."],
    buyer: "You've already bought a report: its price comes off your portrait at checkout (with the same email address).",
    cta: "Start my portrait →",
    note: "WhatsApp or Instagram · the preview is free",
    unsubscribe: "Unsubscribe from these emails",
  },
};
type Lang = keyof typeof COPY;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Same token as src/lib/email.ts (unsubscribeUrl), so /api/unsubscribe accepts the link
function unsubscribeUrl(email: string, lang: string) {
  const secret = process.env.UNSUBSCRIBE_SECRET ?? process.env.SUPABASE_SECRET_KEY ?? "rayan";
  const token = createHmac("sha256", secret).update(email.toLowerCase()).digest("hex").slice(0, 32);
  return `${SITE}/api/unsubscribe?e=${encodeURIComponent(email.toLowerCase())}&t=${token}&l=${lang}`;
}

function render(lang: Lang, buyer: boolean, email: string) {
  const t = COPY[lang];
  const link = `${SITE}/${lang}/portrait?utm_source=email&utm_medium=announce&utm_campaign=portrait`;
  const unsub = unsubscribeUrl(email, lang);
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="display:none;max-height:0;overflow:hidden">${esc(t.preheader)}</div>
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="${SITE}/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%">
      <p style="display:inline-block;margin:18px 0 0;padding:6px 12px;border-radius:999px;background:#ff5a1f;color:#fff;font-size:13px;font-weight:600">${esc(t.badge)}</p>
      <h1 style="font-family:Georgia,serif;font-weight:400;font-size:30px;line-height:1.15;margin:12px 0 10px">${esc(t.title)}</h1>
      <p style="font-size:16px;line-height:1.6;color:#444;margin:0 0 22px">${esc(t.intro)}</p>
      <p style="font-size:13px;font-weight:600;letter-spacing:2px;color:#ff5a1f;margin:0 0 10px">${esc(t.pointsTitle.toUpperCase())}</p>
      ${t.points.map((pt) => `<p style="font-size:16px;line-height:1.5;margin:0 0 8px">✓&nbsp; ${esc(pt)}</p>`).join("")}
      ${buyer ? `<p style="font-size:15px;line-height:1.5;margin:18px 0 0;padding:12px 14px;border-radius:12px;background:#fff3ec;color:#7a2e0e">🎁&nbsp; ${esc(t.buyer)}</p>` : ""}
      <a href="${link}" style="display:block;margin-top:22px;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:17px">${esc(t.cta)}</a>
      <p style="font-size:13px;line-height:1.5;color:#888;margin:14px 0 0;text-align:center">${esc(t.note)}</p>
    </div>
    <p style="font-size:12px;color:#999;text-align:center;margin:18px 0 0"><a href="${unsub}" style="color:#999">${esc(t.unsubscribe)}</a></p>
  </div></body></html>`;
  const text = [
    t.title, "", t.intro, "", t.pointsTitle, ...t.points.map((pt) => `- ${pt}`), ...(buyer ? ["", t.buyer] : []),
    "", `${t.cta.replace(/ →$/, "")} : ${link}`, t.note, "", `${t.unsubscribe} : ${unsub}`,
  ].join("\n");
  return {
    subject: t.subject,
    html,
    text,
    headers: { "List-Unsubscribe": `<${unsub}>, <mailto:${SUPPORT}?subject=stop>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}

async function rest<T>(path: string) {
  const key = process.env.SUPABASE_SECRET_KEY!;
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

/** Everyone who left an email, once, in their latest language; without opt-outs and people who already bought a portrait */
async function recipients() {
  const rows = await rest<{ email: string; lang: string; payment: { method?: string } | null }[]>(
    "chats?select=email,lang,payment,created_at&email=not.is.null&order=created_at.desc&limit=10000",
  );
  const optouts = new Set((await rest<{ email: string }[]>("email_optouts?select=email&limit=10000")).map((r) => r.email.toLowerCase()));
  const portraits = new Set(
    (await rest<{ email: string | null }[]>("portraits?select=email&paid=eq.true&limit=10000")).flatMap((r) => (r.email ? [r.email.trim().toLowerCase()] : [])),
  );
  const out = new Map<string, { lang: Lang; buyer: boolean }>();
  for (const r of rows) {
    const e = r.email.trim().toLowerCase();
    if (/@(resend\.dev|example\.com)$/.test(e) || optouts.has(e) || portraits.has(e)) continue;
    const prev = out.get(e);
    out.set(e, { lang: prev?.lang ?? (r.lang === "fr" ? "fr" : "en"), buyer: !!prev?.buyer || r.payment?.method === "card" });
  }
  return [...out];
}

const { values } = parseArgs({
  options: { preview: { type: "string" }, list: { type: "boolean" }, to: { type: "string" }, buyer: { type: "boolean" }, "send-all": { type: "boolean" } },
});
const resend = new Resend(process.env.RESEND_API_KEY);
const send = async (to: string, lang: Lang, buyer: boolean) => {
  const m = render(lang, buyer, to);
  const { data, error } = await resend.emails.send({ from: FROM, to, replyTo: SUPPORT, subject: m.subject, html: m.html, text: m.text, headers: m.headers });
  console.log(to.replace(/(.{2}).*@/, "$1…@"), lang, buyer ? "acheteur" : "", error ? `ERROR ${error.message}` : `ok ${data?.id}`);
};

if (values.preview) {
  const card = (buyer: boolean) => render("fr", buyer, "apercu@rayanknows.com").html.replace(/^[\s\S]*?<body[^>]*>|<\/body>[\s\S]*$/g, "");
  await writeFile(
    values.preview,
    `<!doctype html><html><head><meta charset="utf-8"><title>E-mail portrait</title></head><body style="margin:0;background:#e9e9e9;font-family:-apple-system,Helvetica,Arial,sans-serif">
<p style="text-align:center;padding:20px 12px 0;color:#555"><b>Objet :</b> ${esc(COPY.fr.subject)}<br><span style="font-size:13px">Pré-en-tête : ${esc(COPY.fr.preheader)}</span></p>
<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px">
<div style="flex:1 1 380px;max-width:560px"><p style="text-align:center;font-weight:600;margin:16px 0 0">Version standard</p>${card(false)}</div>
<div style="flex:1 1 380px;max-width:560px"><p style="text-align:center;font-weight:600;margin:16px 0 0">Version « a déjà acheté un rapport »</p>${card(true)}</div>
</div></body></html>`,
  );
  console.log("preview written", values.preview);
} else if (values.list) {
  const list = await recipients();
  const buyers = list.filter(([, r]) => r.buyer).length;
  const fr = list.filter(([, r]) => r.lang === "fr").length;
  console.log(`${list.length} destinataires · ${buyers} acheteurs · ${fr} en français, ${list.length - fr} en anglais`);
} else if (values.to) {
  await send(values.to, "fr", !!values.buyer);
} else if (values["send-all"]) {
  for (const [email, r] of await recipients()) {
    await send(email, r.lang, r.buyer);
    await new Promise((res) => setTimeout(res, 600));
  }
} else {
  console.log("Use --preview <file>, --list, --to <email> [--buyer] or --send-all");
}
