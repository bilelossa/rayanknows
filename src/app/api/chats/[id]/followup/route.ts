import { ownedRecord } from "@/lib/access";
import { createCheckout } from "@/lib/payments";
import { createFollowUp } from "@/lib/store";

export const maxDuration = 800;

export async function POST(request: Request, ctx: RouteContext<"/api/chats/[id]/followup">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.report) return Response.json({ error: "Rapport introuvable." }, { status: 404 });

  const body = (await request.json().catch(() => ({}))) as { request?: string };
  const ask = body.request?.trim().slice(0, 1500);
  if (!ask) return Response.json({ error: "Dis à Rayan ce que tu veux qu'il creuse." }, { status: 400 });

  const followUp = await createFollowUp(id, ask);
  const url = await createCheckout({ chatId: id, type: "followup", followUpId: followUp.id }, record.email);
  return Response.json({ url, followUpId: followUp.id });
}
