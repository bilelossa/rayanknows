// Joker launch: every report already paid gets its free Joker (like new reports do), then each buyer gets
// one email (their latest paid report) inviting them to use it.
//   NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env.local scripts/announce-joker.mts --list
//   … --preview out.html            French email, sends nothing
//   … --grant                       gives the Jokers (idempotent), sends nothing
//   … --to someone@x.com            one test email, with the founder's latest paid report as the link
//   … --send-all [--skip a@b.c]     grants, then emails every card buyer (opt-outs and --skip left out)
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { jokerEmail, sendJokerEmail } from "../src/lib/email";
import { grantReportJoker } from "../src/lib/joker/store";
import { db, isOptedOut } from "../src/lib/store";

type Row = { id: string; email: string | null; lang: string; access_key: string; participants: Record<string, string>; uploader_alias: string | null; payment: { method?: string; at?: string } | null; report_status: string; created_at: string };

const { values } = parseArgs({ options: { list: { type: "boolean" }, preview: { type: "string" }, grant: { type: "boolean" }, to: { type: "string" }, "send-all": { type: "boolean" }, skip: { type: "string" } } });

const { data, error } = await db().from("chats").select("id,email,lang,access_key,participants,uploader_alias,payment,report_status,created_at").eq("paid", true).eq("report_status", "done").limit(5000);
if (error) throw error;
const paid = (data ?? []) as Row[];
const others = (r: Row) =>
  Object.entries(r.participants)
    .filter(([a]) => a !== r.uploader_alias)
    .slice(0, 3)
    .map(([, n]) => n)
    .join(" & ");

/** One email per card buyer: their latest paid report */
function recipients() {
  const byEmail = new Map<string, Row>();
  for (const r of paid.filter((x) => x.payment?.method === "card" && x.email)) {
    const e = r.email!.trim().toLowerCase();
    const prev = byEmail.get(e);
    if (!prev || r.created_at > prev.created_at) byEmail.set(e, r);
  }
  return [...byEmail.entries()];
}

async function grantAll() {
  let given = 0;
  for (const r of paid) if (await grantReportJoker(r.id)) given++;
  console.log(`Jokers donnés : ${given} (sur ${paid.length} rapports payés ; les autres l'avaient déjà)`);
}

const mail = (to: string, r: Row) => ({ kind: "launch" as const, to, chatId: r.id, accessKey: r.access_key, names: others(r), lang: r.lang });

if (values.list) {
  const list = recipients();
  const opted = (await Promise.all(list.map(([e]) => isOptedOut(e)))).filter(Boolean).length;
  console.log(`${list.length} acheteurs par carte (${opted} désinscrits, exclus) · ${paid.length} rapports payés au total`);
} else if (values.preview) {
  const sample = paid.find((r) => r.lang === "fr") ?? paid[0];
  await writeFile(values.preview, jokerEmail({ ...mail("apercu@rayanknows.com", sample), names: "Yanis" }).html);
  console.log("aperçu écrit", values.preview);
} else if (values.grant) {
  await grantAll();
} else if (values.to) {
  const mine = paid.filter((r) => r.email?.toLowerCase() === values.to!.toLowerCase()).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ?? paid[0];
  await grantReportJoker(mine.id);
  console.log(values.to, await sendJokerEmail(mail(values.to, mine)));
} else if (values["send-all"]) {
  await grantAll();
  for (const [email, r] of recipients()) {
    // --skip: someone who already got it as a test
    if ((await isOptedOut(email)) || email === values.skip?.toLowerCase()) continue;
    const sent = await sendJokerEmail(mail(email, r));
    console.log(email.replace(/(.{2}).*@/, "$1…@"), r.lang, sent.error ? `ERREUR ${sent.error}` : "ok");
    await new Promise((res) => setTimeout(res, 600));
  }
} else {
  console.log("--list, --preview <file>, --grant, --to <email> ou --send-all");
}
