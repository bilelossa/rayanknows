import { notFound } from "next/navigation";
import { ownedRecord } from "@/lib/access";
import { siteUrl } from "@/lib/email";
import { listFollowUps } from "@/lib/store";
import { ChatView } from "./chat-view";

export default async function ChatPage(props: PageProps<"/c/[id]">) {
  const { id } = await props.params;
  const record = await ownedRecord(id);
  if (!record) notFound();
  const followUps = (await listFollowUps(id)).filter((f) => f.status !== "awaiting_payment");

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
      <ChatView
        id={record.id}
        participants={record.participants}
        totalMessages={record.stats.totalMessages}
        perPerson={record.stats.participants.map((p) => ({ alias: p.alias, messages: p.messages }))}
        firstDate={record.stats.firstDate}
        me={record.uploaderAlias}
        lang={record.lang}
        shareUrl={`${siteUrl()}/s/${record.shareId}`}
        initial={{
          preview: record.preview,
          report: record.report,
          reportStatus: record.reportStatus,
          suggestions: record.suggestions,
          followUps,
        }}
      />
    </main>
  );
}
