// Creator kit: turns made-up chats into real Rayan reports with a public share link, for UGC creators to film.
//   npx tsx --conditions=react-server --env-file=.env.local scripts/creator-kit.mts ../../../evals/cases/ck/ck1-situationship-ig [more case folders]
// Each folder holds _chat.txt (WhatsApp format) and case.json ({kind, lang, me, note?, source?}).
// Records are owned by the "creator-kit" session and dated 2020-01-01 so they stay out of the /admin numbers.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { streamReport, usageOf } from "../src/lib/ai/pipeline";
import { loadExport } from "../src/lib/chat/load";
import { computeStats } from "../src/lib/chat/stats";
import { createRecord, updateRecord } from "../src/lib/store";

const site = "https://rayanknows.com";
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

const results = await Promise.all(
  process.argv.slice(2).map(async (dir) => {
    const meta = JSON.parse(await readFile(path.join(dir, "case.json"), "utf8"));
    const chat = await loadExport(new Uint8Array(await readFile(path.join(dir, "_chat.txt"))));
    if (meta.source === "instagram") chat.source = "instagram";
    const stats = computeStats(chat);
    const input = {
      chat,
      stats,
      kind: meta.kind,
      lang: meta.lang,
      uploaderAlias: meta.me && chat.participants[meta.me] ? meta.me : null,
      userNote: meta.note ?? null,
    };
    const { stream, notesUsage } = await streamReport(input);
    const final = await stream.finalMessage();
    const report = final.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    const cost = [...notesUsage, usageOf(final)].reduce((s, u) => s + u.costUsd, 0);

    const record = await createRecord({ ...input, ownerSession: "creator-kit", email: null });
    await updateRecord(record.id, { report, reportStatus: "done" });
    const { error } = await db.from("chats").update({ created_at: "2020-01-01T00:00:00Z" }).eq("id", record.id);
    if (error) throw error;
    return `${path.basename(dir)}  $${cost.toFixed(2)}  ${site}/${meta.lang}/s/${record.shareId}`;
  }),
);
console.log(results.join("\n"));
process.exit(0);
