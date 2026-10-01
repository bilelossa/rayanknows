import { suggestFollowUps } from "@/lib/ai/pipeline";
import { ownedRecord } from "@/lib/access";
import { updateRecord } from "@/lib/store";

export async function POST(_request: Request, ctx: RouteContext<"/api/chats/[id]/suggestions">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.report || record.reportStatus !== "done") return Response.json({ topics: [] });
  if (record.suggestions) return Response.json({ topics: record.suggestions });
  try {
    const { topics, usage } = await suggestFollowUps(record.report, record.lang);
    await updateRecord(id, { suggestions: topics, usage: [...record.usage, usage] });
    return Response.json({ topics });
  } catch (error) {
    console.error(error);
    return Response.json({ topics: [] });
  }
}
