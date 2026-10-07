import { ownedRecord } from "@/lib/access";
import { parseAb } from "@/lib/ab";
import { createCheckout, startPurchase } from "@/lib/payments";
import { visitor } from "@/lib/visitor";

// Without Stripe keys (dev), the generation starts right away inside this request's after()
export const maxDuration = 800;

export async function POST(_request: Request, ctx: RouteContext<"/api/chats/[id]/checkout">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record) return Response.json({ error: "notFound" }, { status: 404 });
  if (record.paid) {
    // Already paid: only relaunch if the previous attempt failed
    if (record.reportStatus === "error") await startPurchase({ chatId: id, type: "report" }, null);
    return Response.json({ url: null });
  }
  const url = await createCheckout({ chatId: id, type: "report" }, record.email, { ...(await visitor()), ab: parseAb(record.ab) });
  return Response.json({ url });
}
