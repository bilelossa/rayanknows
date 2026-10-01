// Compares transcript sizes with and without burst merging, in real tokens (count_tokens is free).
//   npx tsx --env-file=.env.local scripts/measure-compact.mts evals/cases/1-conv-brandon
import Anthropic from "@anthropic-ai/sdk";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { estimateTokens, joinDays, toDayBlocks } from "../src/lib/chat/compact";
import { loadExport } from "../src/lib/chat/load";

const dir = process.argv[2];
const file = (await readdir(dir)).find((f) => /\.(zip|txt)$/.test(f))!;
const chat = await loadExport(new Uint8Array(await readFile(path.join(dir, file))));
const client = new Anthropic();

async function real(text: string) {
  // count_tokens caps at the context window: count in ~300k-char pieces
  let total = 0;
  for (let i = 0; i < text.length; i += 300_000) {
    const r = await client.messages.countTokens({ model: "claude-haiku-4-5", messages: [{ role: "user", content: text.slice(i, i + 300_000) }] });
    total += r.input_tokens;
  }
  return total;
}

for (const merge of [false, true]) {
  const text = joinDays(toDayBlocks(chat.messages, { merge }));
  const tokens = await real(text);
  console.log(`${merge ? "merged" : "before"}: ${text.length.toLocaleString()} chars, estimate ${estimateTokens(text).toLocaleString()}, real ${tokens.toLocaleString()} (${(text.length / tokens).toFixed(2)} chars/token)`);
}
