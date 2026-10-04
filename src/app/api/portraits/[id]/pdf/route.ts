import { ownedPortrait } from "@/lib/access";
import { portraitInput, portraitPdf } from "@/lib/portrait/jobs";

export const maxDuration = 60;

export async function GET(_request: Request, ctx: RouteContext<"/api/portraits/[id]/pdf">) {
  const { id } = await ctx.params;
  const portrait = await ownedPortrait(id);
  if (!portrait?.report || portrait.reportStatus !== "done") return new Response("Not found", { status: 404 });
  const pdf = await portraitPdf(portrait, await portraitInput(portrait), portrait.report);
  if (!pdf) return new Response("PDF failed", { status: 500 });
  return new Response(new Uint8Array(pdf.content), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(pdf.filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
