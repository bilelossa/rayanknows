import { ownedRecord } from "@/lib/access";
import { messages, siteLocale } from "@/i18n";
import type { ChatKind } from "@/lib/chat/types";
import type { Relation } from "@/lib/portrait/types";
import { PortraitWizard, type Seed } from "./wizard";

const RELATION_OF: Record<ChatKind, Relation> = { couple: "partner", group: "friends", friend: "friend", family: "family", work: "work", other: "other" };

export async function generateMetadata(props: PageProps<"/[lang]/portrait/start">) {
  return { title: messages(siteLocale((await props.params).lang)).portrait.metaTitle };
}

// ?from=<chat> (the card at the end of a report): that conversation is already in the list
export default async function PortraitStart(props: PageProps<"/[lang]/portrait/start">) {
  const from = (await props.searchParams).from;
  const record = typeof from === "string" ? await ownedRecord(from) : null;
  const seed: Seed | null = record
    ? {
        chatId: record.id,
        participants: record.participants,
        me: record.uploaderAlias,
        source: record.stats.source === "instagram" ? "instagram" : "whatsapp",
        total: record.stats.totalMessages,
        relation: RELATION_OF[record.kind],
        label: Object.entries(record.participants).length === 2 ? (Object.entries(record.participants).find(([a]) => a !== record.uploaderAlias)?.[1] ?? "") : "",
      }
    : null;
  return <PortraitWizard seed={seed} />;
}
