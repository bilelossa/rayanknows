import { ownedPortrait } from "@/lib/access";

// Polled by the page while the portrait is being written
export async function GET(_request: Request, ctx: RouteContext<"/api/portraits/[id]/status">) {
  const { id } = await ctx.params;
  const portrait = await ownedPortrait(id);
  if (!portrait) return Response.json({ error: "notFound" }, { status: 404 });
  return Response.json({ preview: portrait.preview, report: portrait.report, reportStatus: portrait.reportStatus }, { headers: { "Cache-Control": "no-store" } });
}
