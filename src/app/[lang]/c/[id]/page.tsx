import { notFound } from "next/navigation";
import { ownedRecord } from "@/lib/access";
import { magicLink, siteUrl } from "@/lib/email";
import { getReviewForChat, listFollowUps } from "@/lib/store";
import { SiteHeader } from "@/app/components/site-header";
import { siteLocale } from "@/i18n";
import { portraitPrices } from "@/lib/portrait/prices";
import { ChatView } from "./chat-view";

export default async function ChatPage(props: PageProps<"/[lang]/c/[id]">) {
  const { id, lang } = await props.params;
  const record = await ownedRecord(id);
  if (!record) notFound();
  const followUps = (await listFollowUps(id)).filter((f) => f.status !== "awaiting_payment");

  return (
    <>
    <SiteHeader locale={lang} />
    <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
      <ChatView
        id={record.id}
        participants={record.participants}
        totalMessages={record.stats.totalMessages}
        perPerson={record.stats.participants.map((p) => ({ alias: p.alias, messages: p.messages }))}
        firstDate={record.stats.firstDate}
        me={record.uploaderAlias}
        lang={record.lang}
        reviewed={!!(await getReviewForChat(record.id).catch(() => null))}
        look={record.stats.source === "instagram" ? "instagram" : "whatsapp"}
        portraitPrice={await portraitPrices(siteLocale(lang), { bought: record.payment?.method === "card" || undefined })}
        shareUrl={`${siteUrl()}/${lang}/s/${record.shareId}`}
        browserUrl={record.paid ? null : magicLink(record.id, record.accessKey)}
        initial={{
          preview: record.preview,
          report: record.report,
          reportStatus: record.reportStatus,
          suggestions: record.suggestions,
          followUps,
        }}
      />
    </main>
    </>
  );
}
