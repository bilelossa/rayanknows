import { isLocale } from "@/i18n";
import { ipHash } from "@/lib/abuse";
import { translateReview } from "@/lib/review-translate";
import { db } from "@/lib/store";

// "Translate" under a review on the home page: only published reviews, only into a site language.
// Translations are cached, so a review costs one small Haiku call per language, ever.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PER_MINUTE = 20;
const recent = new Map<string, number[]>();

export async function POST(request: Request, ctx: RouteContext<"/api/reviews/[id]/translate">) {
  const { id } = await ctx.params;
  const { to } = (await request.json().catch(() => ({}))) as { to?: string };
  if (!UUID.test(id) || !isLocale(to)) return Response.json({ error: "badParams" }, { status: 400 });

  const ip = await ipHash();
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((at) => now - at < 60_000);
  if (times.length >= PER_MINUTE) return Response.json({ error: "tooManyUploads" }, { status: 429 });
  recent.set(ip, [...times, now]);

  const { data: review } = await db().from("reviews").select("id,text,lang").eq("id", id).eq("approved", true).eq("consent", true).maybeSingle();
  if (!review) return Response.json({ error: "notFound" }, { status: 404 });
  if (review.lang === to) return Response.json({ text: review.text });
  try {
    return Response.json({ text: await translateReview(review, to) });
  } catch (error) {
    console.error("translate review", id, to, error);
    return Response.json({ error: "generic" }, { status: 502 });
  }
}
