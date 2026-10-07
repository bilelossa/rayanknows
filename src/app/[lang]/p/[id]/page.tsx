import { notFound } from "next/navigation";
import { parseAb, priceArmOf } from "@/lib/ab";
import { SiteHeader } from "@/app/components/site-header";
import { messages, siteLocale } from "@/i18n";
import { ownedPortrait } from "@/lib/access";
import { facetOf, portraitNames, sharedWords } from "@/lib/portrait/compare";
import { formatMoney, portraitPriceOf } from "@/lib/pricing";
import { hasBoughtReport, sessionAb } from "@/lib/store";
import { visitor } from "@/lib/visitor";
import { PortraitView } from "./view";

export async function generateMetadata(props: PageProps<"/[lang]/p/[id]">) {
  return { title: messages(siteLocale((await props.params).lang)).portrait.metaTitle, robots: { index: false, follow: false } };
}

export default async function PortraitPage(props: PageProps<"/[lang]/p/[id]">) {
  const { id, lang } = await props.params;
  const portrait = await ownedPortrait(id);
  if (!portrait) notFound();
  const facets = portrait.chats.map((c) => facetOf({ ...c, me: portrait.meName }, c.stats, portraitNames(portrait.chats))).filter((f) => f !== null);
  // Shown only before paying; the checkout recomputes it on the server
  const price = portraitPriceOf(
    (await visitor()).country,
    !portrait.paid && (await hasBoughtReport({ ownerSession: portrait.ownerSession, email: portrait.email })),
    priceArmOf(parseAb(await sessionAb(portrait.ownerSession))),
  );
  const intl = { fr: "fr-FR", en: "en-GB", es: "es-ES", it: "it-IT", pt: "pt-BR", de: "de-DE", tr: "tr-TR" }[siteLocale(lang)];
  const money = (cents: number) => formatMoney(cents, price.currency, intl);

  return (
    <>
      <SiteHeader locale={lang} />
      <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
        <PortraitView
          id={portrait.id}
          meName={portrait.meName}
          lang={portrait.lang}
          participants={Object.assign({}, ...portrait.chats.map((c) => c.participants))}
          labels={portrait.chats.map((c) => c.label)}
          look={portrait.chats.every((c) => c.source === "instagram") ? "instagram" : "whatsapp"}
          facets={facets}
          shared={sharedWords(facets)}
          price={{ amount: money(price.amount), full: price.deducted ? money(price.full) : null, deducted: price.deducted ? money(price.deducted) : null }}
          initial={{ preview: portrait.preview, report: portrait.report, reportStatus: portrait.reportStatus }}
        />
      </main>
    </>
  );
}
