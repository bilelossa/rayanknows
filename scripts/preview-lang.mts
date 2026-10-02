// Runs the free preview (generatePreview) on eval cases and saves it next to the report.
//   npx tsx --env-file=.env.local scripts/preview-lang.mts --cases 4-en,5-es [--out v2-compact]
import { appendFile, readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { generatePreview } from "../src/lib/ai/pipeline";
import { loadExport } from "../src/lib/chat/load";
import { computeStats } from "../src/lib/chat/stats";

const { values } = parseArgs({ options: { cases: { type: "string" }, out: { type: "string", default: "v2-compact" }, suffix: { type: "string", default: "" } } });
// RAYAN_PREVIEW_MODEL=claude-sonnet-5-5 … --suffix sonnet  to compare preview models
const outDir = path.join("evals/runs", values.out!);
await mkdir(outDir, { recursive: true });
await Promise.all(
  values.cases!.split(",").map(async (id) => {
    const dir = path.join("evals/cases", id);
    const file = (await readdir(dir)).find((f) => /\.(zip|txt)$/i.test(f) && f !== "script.txt")!;
    const meta = JSON.parse(await readFile(path.join(dir, "case.json"), "utf8"));
    const chat = await loadExport(new Uint8Array(await readFile(path.join(dir, file))));
    const started = performance.now();
    const { text, usage } = await generatePreview({
      chat,
      stats: computeStats(chat),
      kind: meta.kind,
      lang: meta.lang,
      uploaderAlias: meta.me && chat.participants[meta.me] ? meta.me : null,
      userNote: meta.note ?? null,
    });
    const s = Math.round(performance.now() - started) / 1000;
    await writeFile(path.join(outDir, `${id}.preview${values.suffix ? "-" + values.suffix : ""}.md`), text);
    await appendFile("evals/runs/_spend.jsonl", JSON.stringify({ step: "preview", case: id, out: values.out, suffix: values.suffix, ...usage, seconds: s, at: new Date().toISOString() }) + "\n");
    console.log(`${id}: preview ${s}s $${usage.costUsd.toFixed(4)} ${text.split(/\s+/).length} words`);
  }),
);
process.exit(0);
