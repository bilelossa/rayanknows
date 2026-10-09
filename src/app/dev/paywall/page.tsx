import { readFile } from "node:fs/promises";
import { notFound } from "next/navigation";
import { ChatView } from "@/app/[lang]/c/[id]/chat-view";
import { SiteHeader } from "@/app/components/site-header";

// Dev only: the preview + paywall page on the ad's fake chat, nothing is fetched or paid
export default async function DevPaywall() {
  if (process.env.NODE_ENV === "production") notFound();
  // The opening of a finished test report stands in for a preview
  const preview = (await readFile("evals/runs/pub/10-pub-sarah.md", "utf8")).slice(0, 1400);
  return (
    <>
      <SiteHeader locale="fr" />
      <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
        <ChatView
          id="dev"
          participants={{ Sarah: "Sarah", Yanis: "Yanis" }}
          totalMessages={657}
          perPerson={[]}
          firstDate="2023-03-11"
          me="Sarah"
          lang="fr"
          browserUrl="https://rayanknows.com/api/open?c=demo&k=demo"
      reportPrice={{ now: "12,99 €", was: "16,99 €", shown: true }}
      jokers={null}
      shareUrl=""
          reviewed={false}
          look="instagram"
          portraitPrice={{ portrait: "17,00 €", full: "29,99 €", report: "12,99 €" }}
          initial={{ preview, report: null, reportStatus: "none", suggestions: null, followUps: [] }}
        />
      </main>
    </>
  );
}
