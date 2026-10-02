// Prints the "words that come back" (stats.topWords) for each eval case, to tune STOPWORDS.
//   npx tsx scripts/top-words.mts [case ids…]
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { loadExport } from "../src/lib/chat/load";
import { computeStats } from "../src/lib/chat/stats";

const ids = process.argv.slice(2);
for (const id of ids.length ? ids : (await readdir("evals/cases")).sort()) {
  const dir = path.join("evals/cases", id);
  const file = (await readdir(dir)).find((f) => /\.(zip|txt)$/i.test(f) && f !== "script.txt");
  if (!file) continue;
  const stats = computeStats(await loadExport(new Uint8Array(await readFile(path.join(dir, file)))));
  console.log(`${id}: ${stats.topWords.map(([w, n]) => `${w} ${n}`).join(", ")}`);
  for (const p of stats.participants) console.log(`   ${p.alias}: ${p.topWords.map(([w]) => w).join(", ")}`);
}
