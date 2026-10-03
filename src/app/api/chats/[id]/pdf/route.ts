import { ownedRecord } from "@/lib/access";
import { pdfFileName, renderReportPdf } from "@/lib/pdf/report-pdf";
import { getFollowUp } from "@/lib/store";

export const maxDuration = 60;

// GET /api/chats/<id>/pdf            → the main report
// GET /api/chats/<id>/pdf?f=<followUpId> → a follow-up report
export async function GET(request: Request, ctx: RouteContext<"/api/chats/[id]/pdf">) {
  const { id } = await ctx.params;
  const record = await ownedRecord(id);
  if (!record?.report) return new Response("Not found", { status: 404 });

  const followUpId = new URL(request.url).searchParams.get("f");
  let markdown = record.report;
  if (followUpId) {
    const f = await getFollowUp(followUpId);
    if (!f || f.chatId !== id || !f.report) return new Response("Not found", { status: 404 });
    markdown = f.report;
  }

  const pdf = await renderReportPdf({
    markdown,
    participants: record.participants,
    uploaderAlias: record.uploaderAlias,
    lang: record.lang,
    followUp: !!followUpId,
    date: new Date(record.createdAt),
    look: record.stats.source === "instagram" ? "instagram" : "whatsapp",
  });
  const name = pdfFileName(record.participants, record.lang, !!followUpId);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
