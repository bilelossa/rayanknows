import { headers } from "next/headers";
import { ipHash } from "@/lib/abuse";
import { deviceOf } from "@/lib/device";
import { saveIssue, sessionTag } from "@/lib/issues";
import { isNoise } from "@/lib/issue-noise";
import { getSession } from "@/lib/session";

// Visitors' browsers report what went wrong for them (lib/client-issues.ts). Sent with sendBeacon,
// so the answer is never read. Capped per network so a broken page or a bot can't flood the table.

const PER_MINUTE = 30;
const recent = new Map<string, number[]>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const clip = (v: unknown, max: number) => (typeof v === "string" && v ? v.slice(0, max) : null);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const area = clip(body?.area, 60);
  const code = clip(body?.code, 80);
  if (!area || !code) return new Response(null, { status: 204 });

  const ip = await ipHash();
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((at) => now - at < 60_000);
  if (times.length >= PER_MINUTE) return new Response(null, { status: 204 });
  recent.set(ip, [...times, now]);

  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  const extra = body?.extra && typeof body.extra === "object" && JSON.stringify(body.extra).length < 2000 ? (body.extra as Record<string, unknown>) : null;
  // Pages still open from before a filter update keep sending in-app browser noise: dropped here too
  if (isNoise({ area, message: clip(body?.message, 500), extra })) return new Response(null, { status: 204 });
  await saveIssue({
    area,
    code,
    message: clip(body?.message, 500),
    path: clip(body?.path, 200),
    lang: clip(body?.lang, 5),
    country: h.get("x-vercel-ip-country"),
    device: deviceOf(ua),
    userAgent: ua.slice(0, 400),
    session: sessionTag(await getSession()),
    chatId: typeof body?.chatId === "string" && UUID.test(body.chatId) ? body.chatId : null,
    extra,
  });
  return new Response(null, { status: 204 });
}
