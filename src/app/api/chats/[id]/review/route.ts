import { ownedRecord } from "@/lib/access";
import { cleanName } from "@/lib/chat/rename";
import { sendAlert } from "@/lib/email";
import { REVIEW_PROMO_ACTIVE } from "@/lib/promo";
import { keepReward, rewardFor } from "@/lib/reward";
import { after } from "next/server";
import { detectReviewLang } from "@/lib/review-translate";
import { getReviewForChat, saveReview, setReviewLang } from "@/lib/store";

// The customer's review of their report (owner only, once the report exists). Sending it unlocks the
// review reward: a single-use -50 % code on the next report, returned here and kept on this device.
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
  // The home page offers a translation only when the review isn't in the visitor's language
  after(async () => {
    const lang = await detectReviewLang(text).catch(() => null);
    if (lang) await setReviewLang(id, lang).catch((e) => console.error("review lang", e));
  });
  return Response.json({ ok: true, reward: await unlock(id) });
}

/** The reward of a chat already reviewed (the review page shows it again) */
export async function GET(_request: Request, ctx: RouteContext<"/api/chats/[id]/review">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.report) return Response.json({ error: "reportNotFound" }, { status: 404 });
  // The code only exists once a review was left
  if (!(await getReviewForChat(id))) return Response.json({ reward: null });
  return Response.json({ reward: await unlock(id) });
}

/** Never fails the review: without the code the customer still sees a thank-you, and the founder is told */
async function unlock(chatId: string) {
  if (!REVIEW_PROMO_ACTIVE) return null;
  try {
    const reward = await rewardFor(chatId);
    if (!reward) return null;
    if (!reward.used) await keepReward(reward.promotionCodeId);
    return { code: reward.code, expiresAt: reward.expiresAt, used: reward.used };
  } catch (error) {
    console.error("review reward", error);
    await sendAlert("Code -50 % non créé", `Avis reçu pour la conv ${chatId}, mais le code Stripe n'a pas pu être créé : ${String(error)}`);
    return null;
  }
}
