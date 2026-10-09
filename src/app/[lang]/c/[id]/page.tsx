import { notFound } from "next/navigation";
import { AB_TEST, parseAb, priceArmOf, showsPrice, type Ab } from "@/lib/ab";
import { ownedRecord } from "@/lib/access";
import { magicLink, siteUrl } from "@/lib/email";
import { getReviewForChat, listFollowUps } from "@/lib/store";
import { SiteHeader } from "@/app/components/site-header";
import { siteLocale } from "@/i18n";
import { portraitPrices } from "@/lib/portrait/prices";
import { formatMoney, priceOf, reportLaunchOf } from "@/lib/pricing";
import { jokerBalance, listJokers, walletOf } from "@/lib/joker/store";
import type { ChatRecord } from "@/lib/store";
import { LOCALE_META } from "@/i18n/locales";
import { visitor } from "@/lib/visitor";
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
        reportPrice={await reportPriceFor(siteLocale(lang), parseAb(record.ab))}
        jokers={record.paid ? await jokersFor(record, siteLocale(lang)) : null}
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

/** The Joker under a bought report: balance, past Jokers, and what a pack costs here */
async function jokersFor(record: ChatRecord, locale: ReturnType<typeof siteLocale>) {
  const intl = LOCALE_META[locale].intl;
  const pack = priceOf("jokers", (await visitor()).country);
  const others = Object.entries(record.participants).filter(([alias]) => alias !== record.uploaderAlias);
  try {
    const w = walletOf(record);
    const [balance, history] = await Promise.all([jokerBalance(w), listJokers(record.id)]);
    return {
      initial: { balance, history },
      otherName: others.length === 1 ? others[0][1] : null,
      exportDate: new Date(`${record.stats.lastDate}T12:00:00Z`).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric" }),
      packPrice: formatMoney(pack.amount, pack.currency, intl),
    };
  } catch (error) {
    // Never takes the report page down
    console.error("jokers", record.id, error);
    return null;
  }
}

/** The report's launch price and the regular one it replaces, in this visitor's currency */
async function reportPriceFor(locale: ReturnType<typeof siteLocale>, ab: Ab | null) {
  const p = reportLaunchOf((await visitor()).country, priceArmOf(ab));
  const intl = LOCALE_META[locale].intl;
  // The price is first seen on Stripe (the A/B test showed it on the paywall to half the visitors)
  return { now: formatMoney(p.amount, p.currency, intl), was: p.was > p.amount ? formatMoney(p.was, p.currency, intl) : null, shown: AB_TEST && showsPrice(ab) };
}
