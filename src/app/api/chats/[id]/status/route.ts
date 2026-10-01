import { ownedRecord } from "@/lib/access";
import { listFollowUps } from "@/lib/store";

// Polled by the page while a report is being written
export async function GET(_request: Request, ctx: RouteContext<"/api/chats/[id]/status">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record) return Response.json({ error: "Conversation introuvable." }, { status: 404 });
  const followUps = (await listFollowUps(id)).filter((f) => f.status !== "awaiting_payment");
  return Response.json(
    { preview: record.preview, report: record.report, reportStatus: record.reportStatus, suggestions: record.suggestions, followUps },
    { headers: { "Cache-Control": "no-store" } },
  );
}
