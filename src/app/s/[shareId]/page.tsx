import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportView } from "@/app/components/report-view";
import { getRecordByShareId } from "@/lib/store";

// Public read-only report, for "Partager le rapport"
export const metadata = { title: "Ce que Rayan pense de nous", robots: { index: false } };

export default async function SharedReport(props: PageProps<"/s/[shareId]">) {
  const { shareId } = await props.params;
  const record = await getRecordByShareId(shareId);
  if (!record?.report || record.reportStatus !== "done") notFound();

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
      <ReportView markdown={record.report} participants={record.participants} uploaderAlias={record.uploaderAlias} lang={record.lang} />
      <div className="mt-14 rounded-3xl bg-ink p-6 text-center text-white">
        <p className="font-serif text-3xl leading-tight">Et vous, qu&apos;est-ce que Rayan dirait ?</p>
        <Link href="/start" className="mt-5 block rounded-2xl bg-white px-6 py-4 text-lg font-medium text-ink">
          Fais lire ta conv à Rayan →
        </Link>
      </div>
    </main>
  );
}
