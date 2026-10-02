import { ownedRecord } from "@/lib/access";
import { cleanName } from "@/lib/chat/rename";
import { saveReview } from "@/lib/store";

// The customer's review of their report (owner only, once the report exists)
export async function POST(request: Request, ctx: RouteContext<"/api/chats/[id]/review">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.report) return Response.json({ error: "reportNotFound" }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as { rating?: number; text?: string; name?: string; consent?: boolean };
  const rating = Math.round(Number(body.rating));
  const text = String(body.text ?? "").trim().slice(0, 600);
  const name = cleanName(String(body.name ?? "")).split(" ")[0];
  if (!(rating >= 1 && rating <= 5) || text.length < 3 || !name) return Response.json({ error: "badParams" }, { status: 400 });

  await saveReview({
    chatId: id,
    rating,
    text,
    name,
    kind: record.kind,
    lang: request.headers.get("x-rk-ui") ?? record.lang,
    country: request.headers.get("x-vercel-ip-country"),
    consent: !!body.consent,
  });
  return Response.json({ ok: true });
}
