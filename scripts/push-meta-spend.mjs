// Saves Meta ad spend per day and country for /admin when there is no META_ADS_TOKEN.
// Input: a JSON file with the rows read from the Meta Ads account (ad account level, country breakdown,
// one row per day): [{ date_start, country, amount_spent: { value }, clicks }]. Days in the input replace
// the same days already saved (Meta revises the last days), older days are kept.
// Run: node scripts/push-meta-spend.mjs rows.json
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const PATH = "admin/meta-spend.json";
const env = Object.fromEntries(
  fs
    .readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY);

let input = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
if (typeof input === "string") input = JSON.parse(input);
if (!Array.isArray(input)) input = JSON.parse(input.ad_entities ?? "[]");
const fresh = input.map((r) => ({
  day: r.date_start,
  country: r.country && r.country !== "unknown" ? r.country : null,
  spend: Number(r.amount_spent?.value ?? r.spend ?? 0),
  clicks: Number(r.clicks ?? 0),
}));
if (fresh.some((r) => !/^\d{4}-\d{2}-\d{2}$/.test(r.day ?? ""))) throw new Error("Each row needs a date_start (use one row per day)");
// Days asked for but without spend count as 0 € (pass them with --days a,b,c)
const daysArg = process.argv.indexOf("--days");
const days = new Set([...fresh.map((r) => r.day), ...(daysArg > 0 ? process.argv[daysArg + 1].split(",") : [])]);

const { data } = await db.storage.from("chats").download(PATH);
const saved = data ? JSON.parse(await data.text()) : { rows: [] };
const rows = [...saved.rows.filter((r) => !days.has(r.day)), ...fresh].sort((a, b) => a.day.localeCompare(b.day));
const body = JSON.stringify({ updatedAt: new Date().toISOString(), rows });
const { error } = await db.storage.from("chats").upload(PATH, body, { contentType: "application/json", upsert: true });
if (error) throw error;
const total = rows.reduce((a, r) => a + r.spend, 0);
console.log(`Saved ${rows.length} rows (${fresh.length} new) · ${total.toFixed(2)} € in total`);
