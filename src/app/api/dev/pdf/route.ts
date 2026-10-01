import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderReportPdf } from "@/lib/pdf/report-pdf";

// Dev only: renders a test-bench report as PDF (no auth, local files)
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const file = new URL(request.url).searchParams.get("run") ?? "v2-ton/1-conv-brandon";
  const markdown = await readFile(path.join(process.cwd(), "evals", "runs", `${path.normalize(file).replace(/^(\.\.[/\\])+/, "")}.md`), "utf8");
  const pdf = await renderReportPdf({ markdown, participants: { didim: "didim", Bilel: "Bilel" }, uploaderAlias: "Bilel", lang: "fr", kicker: "Rapport", date: new Date() });
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf" } });
}
