import { notFound } from "next/navigation";
import { listRecipients, renderEmail, type CampaignId, type Recipient } from "@/lib/campaigns";
import { nudgeEmail } from "@/lib/email";

// Dev only: the founder's campaign emails in each language on made-up data, and who would get them
// (addresses masked). Nothing is sent from here.

const SAMPLE_PREVIEW = "# Tu mets des vus, dans la vraie vie aussi.\n\nIl y a quelque chose de très précis dans votre façon de ne pas vous répondre…";
const SAMPLE: Recipient = {
  chatId: "dev",
  email: "test@example.com",
  lang: "fr",
  country: "FR",
  createdAt: new Date().toISOString(),
  names: "Léa & Yanis",
  title: "Tu mets des vus, dans la vraie vie aussi.",
  accessKey: "dev",
  preview: SAMPLE_PREVIEW,
  totalMessages: 4812,
  others: 0,
};
const SAMPLES: Recipient[] = [
  SAMPLE,
  { ...SAMPLE, lang: "en", country: "US", names: "Emma & Jake", title: "You leave people on read in real life too.", preview: "# You leave people on read in real life too.\n\n…" },
  { ...SAMPLE, lang: "es", country: "MX", names: "Lucía & Diego", title: "También dejas en visto en la vida real.", preview: "# También dejas en visto en la vida real.\n\n…" },
  { ...SAMPLE, lang: "tr", country: "TR", names: "Elif & Emre", title: "Gerçek hayatta da görüldü atıyorsun.", preview: "# Gerçek hayatta da görüldü atıyorsun.\n\n…" },
];

const mask = (e: string) => e.replace(/^(.{3}).*(@.*)$/, "$1…$2");

export default async function DevEmails() {
  if (process.env.NODE_ENV === "production") notFound();
  const campaigns: CampaignId[] = ["hesitation", "comeBack", "review"];
  const lists = await Promise.all(campaigns.map((c) => listRecipients(c)));
  return (
    <main className="mx-auto max-w-6xl p-6 font-sans">
      {(() => {
        // The automatic reminder sent 1-48 h after a preview (before the founder's campaign)
        const n = nudgeEmail({ to: SAMPLE.email, chatId: "dev", accessKey: "dev", names: SAMPLE.names, lang: "fr", preview: SAMPLE_PREVIEW, totalMessages: SAMPLE.totalMessages });
        return (
          <section className="mb-16">
            <h1 className="text-2xl font-bold" data-subject="nudge-fr">
              {n.subject}
            </h1>
            <iframe title="nudge-fr" srcDoc={n.html} className="mt-2 h-[820px] w-[420px] rounded-xl border bg-white" />
          </section>
        );
      })()}
      {campaigns.map((c, i) => (
        <section key={c} className="mb-16">
          <h1 className="text-2xl font-bold">
            {c} · {lists[i].length} destinataires
          </h1>
          <ul className="mt-2 text-sm" data-list={c}>
            {lists[i].map((r) => (
              <li key={r.chatId}>
                {mask(r.email)} · {r.lang} · {r.country} · {r.createdAt.slice(0, 10)} · {r.title}
                {r.others ? ` (+${r.others})` : ""}
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-4 lg:grid-cols-4">
            {SAMPLES.map((s) => {
              const { subject, html } = renderEmail(c, s);
              return (
                <div key={s.lang}>
                  <p className="text-sm font-semibold" data-subject={`${c}-${s.lang}`}>
                    {subject}
                  </p>
                  <iframe title={`${c}-${s.lang}`} srcDoc={html} className="mt-2 h-[820px] w-full rounded-xl border bg-white" />
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
