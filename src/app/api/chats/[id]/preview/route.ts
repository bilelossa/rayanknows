import { generatePreview } from "@/lib/ai/pipeline";
import { earlierFreePreview } from "@/lib/free-preview";
import { saveIssue, sessionTag } from "@/lib/issues";
import { ipHash, previewAllowed } from "@/lib/abuse";
import { ownedRecord } from "@/lib/access";
import { loadChat, updateRecord } from "@/lib/store";

export const maxDuration = 120;

export async function POST(_request: Request, ctx: RouteContext<"/api/chats/[id]/preview">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record) return Response.json({ error: "notFound" }, { status: 404 });

  // One preview per upload: regenerating would let people farm free reads
  if (record.preview) return Response.json({ preview: record.preview });
  // One free preview per person until they pay once (lib/free-preview.ts): no AI call, they can still buy
  const ip = await ipHash();
  if (!record.paid) {
    const earlier = await earlierFreePreview("report", id, { session: record.ownerSession, email: record.email, ipHash: ip }).catch((e) => (console.error("free preview check", e), null));
    if (earlier) {
      await saveIssue({ area: "preview.blocked", code: "previewUsed", chatId: id, lang: record.lang, session: sessionTag(record.ownerSession) });
      return Response.json({ error: "previewUsed", first: earlier.sameSession ? earlier.id : null }, { status: 402 });
    }
  }
  if (!(await previewAllowed(record.ownerSession, ip))) {
    return Response.json({ error: "tooManyPreviews" }, { status: 429 });
  }
  try {
    const { text, usage } = await generatePreview({ ...record, chat: await loadChat(id) });
    await updateRecord(id, { preview: text, usage: [...record.usage, usage] });
    return Response.json({ preview: text });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "previewFailed" }, { status: 502 });
  }
}
