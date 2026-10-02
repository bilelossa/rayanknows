// Parses the synthetic exports from gen-lang-chats.mts and compares them with the ground truth.
//   npx tsx scripts/check-parse.mts
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { loadExport } from "../src/lib/chat/load";

const DIR = "evals/runs/_parser-fixtures";
type Truth = { sender: string; media: boolean; deleted: boolean; text: string; iso: string };
let failures = 0;

for (const f of (await readdir(DIR)).filter((f) => f.endsWith(".txt")).sort()) {
  const truth: { people: Record<string, string>; messages: Truth[] } = JSON.parse(await readFile(path.join(DIR, f.replace(".txt", "-truth.json")), "utf8"));
  const chat = await loadExport(new Uint8Array(await readFile(path.join(DIR, f))));
  const problems: string[] = [];
  const t = truth.messages;
  const m = chat.messages;
  if (m.length !== t.length) problems.push(`count ${m.length} vs truth ${t.length}`);
  // display name -> alias
  const aliasOf = new Map(Object.entries(chat.participants).map(([alias, name]) => [name, alias]));
  const expectedPeople = Object.values(truth.people)
    .filter((d) => t.some((x) => truth.people[x.sender] === d))
    .map((d) => d.replace(/^\+[\d\s-]+$/, "P1"));
  const gotPeople = Object.entries(chat.participants).map(([a, n]) => (/^P\d$/.test(a) ? a : n));
  const missing = expectedPeople.filter((p) => !gotPeople.includes(p));
  const extra = gotPeople.filter((p) => !expectedPeople.includes(p));
  if (missing.length || extra.length) problems.push(`participants missing=${JSON.stringify(missing)} extra=${JSON.stringify(extra)}`);
  const n = Math.min(m.length, t.length);
  let shown = 0;
  for (let i = 0; i < n; i++) {
    const want = t[i];
    const got = m[i];
    const wantSender = /^\+/.test(truth.people[want.sender]) ? "P1" : aliasOf.get(truth.people[want.sender]);
    const wantText = want.text.replace(/\+?\d[\d\s().-]{7,}\d/g, "[numéro]").trim();
    const issues: string[] = [];
    if (got.sender !== wantSender) issues.push(`sender ${got.sender}≠${wantSender}`);
    if (got.media !== want.media) issues.push(`media ${got.media}≠${want.media}`);
    if (got.deleted !== want.deleted) issues.push(`deleted ${got.deleted}≠${want.deleted}`);
    if (got.text !== wantText) issues.push(`text ${JSON.stringify(got.text.slice(0, 80))}≠${JSON.stringify(wantText.slice(0, 80))}`);
    if (new Date(got.ts).toISOString().slice(0, 16) !== want.iso.slice(0, 16)) issues.push(`ts ${new Date(got.ts).toISOString()}≠${want.iso}`);
    if (issues.length) {
      problems.push(`#${i}: ${issues.join("; ")}`);
      if (++shown >= 8) break;
    }
  }
  const media = m.filter((x) => x.media).length;
  const deleted = m.filter((x) => x.deleted).length;
  const status = problems.length ? "FAIL" : "ok";
  if (problems.length) failures++;
  console.log(
    `${status.padEnd(4)} ${f.padEnd(16)} ${m.length} msgs (truth ${t.length}), media ${media}/${t.filter((x) => x.media).length}, deleted ${deleted}/${t.filter((x) => x.deleted).length}, ` +
      `${chat.dateOrder}, ${new Date(m[0].ts).toISOString().slice(0, 10)} → ${new Date(m.at(-1)!.ts).toISOString().slice(0, 10)}, people ${Object.keys(chat.participants).join("/")}, skipped ${chat.skippedLines}`,
  );
  for (const p of problems.slice(0, 10)) console.log("     " + p);
}
process.exit(failures ? 1 : 0);
