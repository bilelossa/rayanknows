// Regenerates the full report and the free preview for eval cases with the current prompts.
//   npx tsx --env-file=.env.local scripts/gen-case.mts --cases 9-ig-founder --out ig-v2 [--fresh-notes] [--no-report] [--no-preview]
// The case folder holds a WhatsApp export (.zip/.txt) or chat.json (a stored ParsedChat, e.g. Instagram).
// Reading notes are reused from evals/runs/_notes/<case>.json unless --fresh-notes.
import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { generatePreview, streamReport, usageOf, type Usage } from "../src/lib/ai/pipeline";
import { loadExport } from "../src/lib/chat/load";
import { computeStats } from "../src/lib/chat/stats";
import type { ParsedChat } from "../src/lib/chat/types";

const { values } = parseArgs({
  options: {
    cases: { type: "string" },
    out: { type: "string" },
    "fresh-notes": { type: "boolean", default: false },
    "no-report": { type: "boolean", default: false },
    "no-preview": { type: "boolean", default: false },
  },
});
const outDir = path.join("evals/runs", values.out!);
await mkdir(outDir, { recursive: true });

await Promise.all(
  values.cases!.split(",").map(async (id) => {
    const dir = path.join("evals/cases", id);
    const meta = JSON.parse(await readFile(path.join(dir, "case.json"), "utf8"));
    let chat: ParsedChat;
    if (existsSync(path.join(dir, "chat.json"))) chat = JSON.parse(await readFile(path.join(dir, "chat.json"), "utf8"));
    else {
      const file = (await readdir(dir)).find((f) => /\.(zip|txt)$/i.test(f) && f !== "script.txt")!;
      chat = await loadExport(new Uint8Array(await readFile(path.join(dir, file))));
    }
    const input = {
      chat,
      stats: computeStats(chat),
      kind: meta.kind,
      lang: meta.lang,
      uploaderAlias: meta.me && chat.participants[meta.me] ? meta.me : null,
      userNote: meta.note ?? null,
    };
    const spend: Usage[] = [];
    // Like the site, the report waits for the preview: it opens by finishing where the preview stopped
    const preview = values["no-preview"]
      ? Promise.resolve(null)
      : generatePreview(input).then(async ({ text, usage }) => {
          spend.push(usage);
          await writeFile(path.join(outDir, `${id}.preview.md`), text);
          return text;
        });
    const jobs: Promise<unknown>[] = [preview];
    if (!values["no-report"]) {
      jobs.push(
        (async () => {
          const notesFile = path.join("evals/runs/_notes", `${id}${values["fresh-notes"] ? `.${values.out}` : ""}.json`);
          const cached: string[] | undefined = existsSync(notesFile) ? JSON.parse(await readFile(notesFile, "utf8")) : undefined;
          const { stream, notesUsage, notes } = await streamReport(input, { notes: cached, preview: await preview });
          if (notes && !cached) await writeFile(notesFile, JSON.stringify(notes));
          const final = await stream.finalMessage();
          spend.push(...notesUsage, usageOf(final));
          await writeFile(path.join(outDir, `${id}.md`), final.content.filter((b) => b.type === "text").map((b) => b.text).join(""));
        })(),
      );
    }
    await Promise.all(jobs);
    const cost = spend.reduce((s, u) => s + u.costUsd, 0);
    await appendFile("evals/runs/_spend.jsonl", JSON.stringify({ step: "gen-case", case: id, out: values.out, usage: spend, costUsd: cost, at: new Date().toISOString() }) + "\n");
    console.log(`${id}: $${cost.toFixed(3)}`);
  }),
);
process.exit(0);
