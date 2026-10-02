import { ownedRecord } from "@/lib/access";
import { createCheckout } from "@/lib/payments";
import { createFollowUp } from "@/lib/store";
import { visitor } from "@/lib/visitor";

export const maxDuration = 800;

export async function POST(request: Request, ctx: RouteContext<"/api/chats/[id]/followup">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.report) return Response.json({ error: "reportNotFound" }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as { request?: string };
  const ask = body.request?.trim().slice(0, 1500);
  if (!ask) return Response.json({ error: "emptyFollowUp" }, { status: 400 });

  const followUp = await createFollowUp(id, ask);
  const url = await createCheckout({ chatId: id, type: "followup", followUpId: followUp.id }, record.email, await visitor());
  return Response.json({ url, followUpId: followUp.id });
}
