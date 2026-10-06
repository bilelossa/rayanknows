import { redirect } from "next/navigation";
import { ownedRecord } from "@/lib/access";
import { splitReport } from "@/lib/report-format";
import { getReviewForChat } from "@/lib/store";
import { SiteHeader } from "@/app/components/site-header";
import { campaignCopy } from "@/i18n/campaigns";
import { REVIEW_PROMO_ACTIVE } from "@/lib/promo";
import { AvisForm } from "./avis-form";

// Where the review email lands (through /api/open, which signs this device in as the owner):
// "did I get it right?" in two lines, and the -50 % code on the next report once sent.
export default async function AvisPage(props: PageProps<"/[lang]/c/[id]/avis">) {
  const { id, lang } = await props.params;
  const record = await ownedRecord(id);
  if (!record) redirect(`/${lang}`);
  if (!record.report || !REVIEW_PROMO_ACTIVE) redirect(`/${lang}/c/${id}${record.report ? "#review" : ""}`);
  const c = campaignCopy(lang).reward;
  const title = splitReport(record.report).title;
  const reviewed = !!(await getReviewForChat(id).catch(() => null));

  return (
    <>
      <SiteHeader locale={lang} />
      <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
        <div className="rounded-[30px] bg-[#fff3ec] p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <img src="/rayan/avatar.webp" alt="Rayan" width={52} height={52} className="rounded-full" />
            <span className="text-xs font-bold tracking-[0.2em] text-[#ff5a1f]">{c.kicker}</span>
          </div>
          <h1 className="mt-4 font-serif text-[2.3rem] leading-[1.05]">{c.title}</h1>
          {title && <p className="mt-2 font-serif text-xl italic text-muted">{title}</p>}
          <p className="mt-3 text-muted">{c.hint}</p>
          <div className="mt-6">
            <AvisForm id={id} reviewed={reviewed} />
          </div>
        </div>
      </main>
    </>
  );
}
