import { ownedRecord } from "@/lib/access";
import { createCheckout } from "@/lib/payments";
import { visitor } from "@/lib/visitor";

// Buying a pack of 10 Jokers, from a bought report (the Jokers go to its buyer)
export async function POST(_request: Request, ctx: RouteContext<"/api/chats/[id]/jokers">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.paid) return Response.json({ error: "notFound" }, { status: 404 });
  const url = await createCheckout({ chatId: id, type: "jokers" }, record.email, await visitor());
  return Response.json({ url });
}
