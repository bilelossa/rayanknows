// Runs the whole pipeline on a local WhatsApp export, without the website.
//
//   npm run try -- path/to/export.zip --lang fr --kind couple --me Bilel --note "c'est mon ex"
//   npm run try -- path/to/export.txt --preview-only
//
// Writes stats.json, preview.md, report.md and usage.json to out/<file name>/.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { generatePreview, streamReport, usageOf, type Usage } from "../src/lib/ai/pipeline";
import { estimateTokens, joinDays, toDayBlocks } from "../src/lib/chat/compact";
import { loadExport } from "../src/lib/chat/load";
import { computeStats } from "../src/lib/chat/stats";
import { REPORT_LANGS, type ChatKind, type ReportLang } from "../src/lib/chat/types";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    lang: { type: "string", default: "fr" },
    kind: { type: "string", default: "other" },
    me: { type: "string" },
    note: { type: "string" },
    "preview-only": { type: "boolean", default: false },
    "stats-only": { type: "boolean", default: false },
  },
});

const file = positionals[0];
if (!file) {
  console.error("Usage: npm run try -- <export.txt|export.zip> [--lang fr] [--kind couple|group|friend|family|work|other] [--me Name] [--note '…'] [--preview-only] [--stats-only]");
  process.exit(1);
}
if (!REPORT_LANGS.includes(values.lang as ReportLang)) throw new Error(`--lang must be one of ${REPORT_LANGS.join(", ")}`);

const outDir = path.join("out", path.basename(file).replace(/\.[^.]+$/, ""));
await mkdir(outDir, { recursive: true });

const chat = await loadExport(new Uint8Array(await readFile(file)));
const stats = computeStats(chat);
const tokens = estimateTokens(joinDays(toDayBlocks(chat.messages)));
await writeFile(path.join(outDir, "stats.json"), JSON.stringify(stats, null, 2));
console.log(
  `${stats.totalMessages} messages, ${stats.participantsCount} participants (${Object.keys(chat.participants).join(", ")}), ` +
    `${stats.firstDate} → ${stats.lastDate}, ~${Math.round(tokens / 1000)}k tokens compacts`,
);
if (values["stats-only"]) process.exit(0);

const input = {
  chat,
  stats,
  kind: values.kind as ChatKind,
  lang: values.lang as ReportLang,
  uploaderAlias: values.me && chat.participants[values.me] ? values.me : null,
  userNote: values.note ?? null,
};
const usage: Usage[] = [];

console.log("\n— Aperçu —\n");
const preview = await generatePreview(input);
usage.push(preview.usage);
console.log(preview.text);
await writeFile(path.join(outDir, "preview.md"), preview.text);

if (!values["preview-only"]) {
  console.log("\n— Rapport complet —\n");
  const { stream, notesUsage } = await streamReport(input, {
    onNotesProgress: (done, total) => process.stderr.write(`\rLecture de la conversation : ${done}/${total} tranches`),
    // Like the site: the report opens by finishing where the preview stopped
    preview: preview.text,
  });
  usage.push(...notesUsage);
  stream.on("text", (t) => process.stdout.write(t));
  const final = await stream.finalMessage();
  usage.push(usageOf(final));
  const report = final.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  await writeFile(path.join(outDir, "report.md"), report);
}

const total = usage.reduce((s, u) => s + u.costUsd, 0);
await writeFile(path.join(outDir, "usage.json"), JSON.stringify(usage, null, 2));
console.log(`\n\nCoût IA : $${total.toFixed(3)} (${usage.length} appels) → ${outDir}/`);
