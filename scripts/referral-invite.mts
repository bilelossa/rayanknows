// Invites a happy customer to the referral pilot (lib/referral.ts): her own link, a free report per sale through it.
//   npx tsx --env-file=.env.local scripts/referral-invite.mts --name Charlotte --code charlotte --until "30 novembre" --max 5 --preview out.html
//   … --to someone@x.com   sends it (French only for now)
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { Resend } from "resend";

const { values } = parseArgs({ options: { name: { type: "string" }, code: { type: "string" }, until: { type: "string" }, max: { type: "string" }, to: { type: "string" }, preview: { type: "string" } } });
const { name, code, until, max } = values;
if (!name || !code || !until || !max) throw new Error("--name, --code, --until et --max sont obligatoires");

const link = `https://rayanknows.com/fr?utm_source=parrainage&utm_campaign=${encodeURIComponent(code)}`;
const subject = "Un petit cadeau de Rayan 🎁";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const paragraphs = [
  `Salut ${name},`,
  "On a vu que tu étais revenue voir Rayan plusieurs fois ces derniers jours, et ça nous fait super plaisir. Merci !",
  "Pour te remercier, on te propose quelque chose : voici ton lien personnel 👉",
];
const after = [
  "Partage-le à tes copines, ta famille, à qui tu veux. **Pour chaque personne qui achète un rapport en passant par ton lien, on t'offre un rapport complet**, à utiliser sur la conversation de ton choix.",
  `On t'envoie ton code par mail à chaque fois que ça arrive. L'offre est valable jusqu'au ${until}, dans la limite de ${max} rapports offerts.`,
  "Merci encore de faire confiance à Rayan 🧡",
];
const bold = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const p = (s: string) => `<p style="font-size:16px;line-height:1.6;color:#333;margin:0 0 16px">${bold(s)}</p>`;

const html = `<!doctype html><html><body style="margin:0;background:#f6f6f6;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#111">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="background:#fff;border-radius:20px;padding:28px">
      <img src="https://rayanknows.com/rayan/avatar.webp" width="56" height="56" alt="Rayan" style="border-radius:50%;margin-bottom:16px">
      ${paragraphs.map(p).join("\n      ")}
      <a href="${link}" style="display:block;text-align:center;background:#111;color:#fff;text-decoration:none;padding:16px;border-radius:14px;font-size:15px;margin:0 0 20px;word-break:break-all">${esc(link.replace("https://", ""))}</a>
      ${after.map(p).join("\n      ")}
      <p style="font-size:16px;color:#333;margin:0">L'équipe Rayan Knows</p>
    </div>
  </div></body></html>`;
const text = [...paragraphs, link, "", ...after.map((s) => s.replace(/\*\*/g, "")), "", "L'équipe Rayan Knows"].join("\n\n");

if (values.preview) {
  await writeFile(values.preview, html);
  console.log("aperçu écrit", values.preview);
}
if (values.to) {
  const { data, error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: process.env.RAYAN_EMAIL_FROM ?? "Rayan <support@rayanknows.com>",
    to: values.to,
    replyTo: "support@rayanknows.com",
    subject,
    html,
    text,
  });
  console.log(values.to.replace(/(.{2}).*@/, "$1…@"), error ? `ERREUR ${error.message}` : `envoyé ${data?.id}`);
}
