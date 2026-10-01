import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { countRecent } from "./store";

// Free previews cost real money (~$0.04 each): cap them per device and per network.
// Paid conversations don't count. Numbers are deliberately generous for real people.
const PREVIEWS_PER_DAY = 6;
const UPLOADS_PER_HOUR = 20;

/** Hash of the visitor's IP (salted, so the raw IP is never stored) */
export async function ipHash() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  const salt = process.env.IP_HASH_SALT ?? process.env.SUPABASE_SECRET_KEY ?? "rayan";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export async function previewAllowed(session: string, ip: string) {
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [bySession, byIp] = await Promise.all([
    countRecent({ ownerSession: session, since, previewOnly: true }),
    countRecent({ ipHash: ip, since, previewOnly: true }),
  ]);
  return bySession < PREVIEWS_PER_DAY && byIp < PREVIEWS_PER_DAY * 2;
}

export async function uploadAllowed(ip: string) {
  const since = new Date(Date.now() - 3600_000).toISOString();
  return (await countRecent({ ipHash: ip, since })) < UPLOADS_PER_HOUR;
}
