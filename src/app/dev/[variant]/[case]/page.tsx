import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";
import { ReportView } from "@/app/components/report-view";
import { loadExport } from "@/lib/chat/load";
import type { ReportLang } from "@/lib/chat/types";

// Dev only: renders a report from the test bench (evals/runs/<variant>/<case>.md) with the real layout (?look=instagram for DMs).
export default async function DevReport(props: PageProps<"/dev/[variant]/[case]">) {
  if (process.env.NODE_ENV === "production") notFound();
  const { variant, case: caseId } = await props.params;
  const caseDir = path.join(process.cwd(), "evals", "cases", path.basename(caseId));
  const file = path.join(process.cwd(), "evals", "runs", path.basename(variant), `${path.basename(caseId)}.md`);
  if (!existsSync(file) || !existsSync(caseDir)) notFound();

  const meta = JSON.parse(await readFile(path.join(caseDir, "case.json"), "utf8")) as { me?: string; lang?: ReportLang };
  const exportName = (await readdir(caseDir)).find((f) => /\.(zip|txt)$/i.test(f));
  const chat = await loadExport(new Uint8Array(await readFile(path.join(caseDir, exportName!))));

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
      <ReportView
        markdown={await readFile(file, "utf8")}
        participants={chat.participants}
        uploaderAlias={meta.me ?? null}
        lang={meta.lang ?? "fr"}
        look={(await props.searchParams).look === "instagram" ? "instagram" : "whatsapp"}
      />
    </main>
  );
}
