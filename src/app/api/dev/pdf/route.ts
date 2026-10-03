import { readFile } from "node:fs/promises";
import path from "node:path";
import { renderReportPdf } from "@/lib/pdf/report-pdf";

// Dev only: renders a test-bench report as PDF (no auth, local files)
export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const file = new URL(request.url).searchParams.get("run") ?? "v2-ton/1-conv-brandon";
  const markdown = await readFile(path.join(process.cwd(), "evals", "runs", `${path.normalize(file).replace(/^(\.\.[/\\])+/, "")}.md`), "utf8");
  // ?names=Sarah,Yanis&me=Sarah&look=instagram for another test case or the DM styling
  const params = new URL(request.url).searchParams;
  const names = (params.get("names") ?? "didim,Bilel").split(",");
  const pdf = await renderReportPdf({
    markdown,
    participants: Object.fromEntries(names.map((n) => [n, n])),
    uploaderAlias: params.get("me") ?? "Bilel",
    lang: "fr",
    followUp: false,
    date: new Date(),
    look: params.get("look") === "instagram" ? "instagram" : "whatsapp",
  });
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf" } });
}
