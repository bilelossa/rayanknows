import { isLocale } from "@/i18n";
import { ipHash } from "@/lib/abuse";
import { sendComeBackLink } from "@/lib/email";
import { isOptedOut } from "@/lib/store";

// "Send me the link to come back", offered only while Meta prepares an Instagram export.
// One fixed email to the address typed; capped per network so the form can't be used to spam.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PER_HOUR = 3;
const recent = new Map<string, number[]>();

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (body.website) return Response.json({ ok: true });
  const email = String(body.email ?? "").trim().toLowerCase();
  const lang = String(body.lang ?? "");
  if (!EMAIL.test(email) || email.length > 200 || !isLocale(lang)) return Response.json({ error: "badParams" }, { status: 400 });

  const ip = await ipHash();
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((at) => now - at < 3600_000);
  if (times.length >= PER_HOUR) return Response.json({ error: "tooManyUploads" }, { status: 429 });
  recent.set(ip, [...times, now]);

  if (await isOptedOut(email)) return Response.json({ ok: true });
  // Only the ad's utm_*, fbclid and a creator's trybe= travel into the link
  const query = new URLSearchParams([...new URLSearchParams(String(body.query ?? ""))].filter(([k]) => /^(utm_\w+|fbclid|trybe)$/.test(k)).slice(0, 8)).toString();
  const sent = await sendComeBackLink({ to: email, lang, query });
  return sent.error ? Response.json({ error: "connection" }, { status: 502 }) : Response.json({ ok: true });
}
