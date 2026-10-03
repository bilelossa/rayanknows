import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportView } from "@/app/components/report-view";
import { SiteHeader } from "@/app/components/site-header";
import { messages, siteLocale } from "@/i18n";
import { splitReport } from "@/lib/report-format";
import { getRecordByShareId } from "@/lib/store";

// Public read-only report, for "Partager le rapport"
export async function generateMetadata(props: PageProps<"/[lang]/s/[shareId]">) {
  const { shareId, lang } = await props.params;
  const t = messages(lang).meta;
  const record = await getRecordByShareId(shareId);
  const title = record?.report ? splitReport(record.report).title : t.shareTitle;
  return {
    title: `${title} · Rayan`,
    description: t.shareDescription,
    robots: { index: false },
  };
}

export default async function SharedReport(props: PageProps<"/[lang]/s/[shareId]">) {
  const { shareId, lang } = await props.params;
  const locale = siteLocale(lang);
  const t = messages(locale).report;
  const record = await getRecordByShareId(shareId);
  if (!record?.report || record.reportStatus !== "done") notFound();

  return (
    <>
    <SiteHeader locale={locale} />
    <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
      <ReportView
        markdown={record.report}
        participants={record.participants}
        uploaderAlias={record.uploaderAlias}
        lang={record.lang}
        look={record.stats.source === "instagram" ? "instagram" : "whatsapp"}
      />
      <div className="mt-14 rounded-3xl bg-ink p-6 text-center text-white">
        <p className="font-serif text-3xl leading-tight">{t.sharedCtaTitle}</p>
        <Link href={`/${locale}/start`} className="mt-5 block rounded-2xl bg-white px-6 py-4 text-lg font-medium text-ink">
          {t.sharedCta}
        </Link>
      </div>
    </main>
    </>
  );
}
