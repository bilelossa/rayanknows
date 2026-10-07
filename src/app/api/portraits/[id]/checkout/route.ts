import { ownedPortrait } from "@/lib/access";
import { parseAb } from "@/lib/ab";
import { createCheckout, startPurchase } from "@/lib/payments";
import { hasBoughtReport, sessionAb } from "@/lib/store";
import { visitor } from "@/lib/visitor";

export const maxDuration = 800;

export async function POST(_request: Request, ctx: RouteContext<"/api/portraits/[id]/checkout">) {
  const { id } = await ctx.params;
  const portrait = await ownedPortrait(id);
  if (!portrait) return Response.json({ error: "notFound" }, { status: 404 });
  if (portrait.paid) {
    // Already paid: only relaunch if the previous attempt failed
    if (portrait.reportStatus === "error") await startPurchase({ portraitId: id, type: "portrait" }, null);
    return Response.json({ url: null });
  }
  // The deduction is decided here, on the server, from a real card payment: never from the browser
  const boughtReport = await hasBoughtReport({ ownerSession: portrait.ownerSession, email: portrait.email });
  // During the report price test, the deduction is the report price this person was offered
  const ab = parseAb(await sessionAb(portrait.ownerSession));
  const url = await createCheckout({ portraitId: id, type: "portrait" }, portrait.email, { ...(await visitor()), boughtReport, ab });
  return Response.json({ url });
}
