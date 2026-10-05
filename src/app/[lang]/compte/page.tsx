import Link from "next/link";
import { RayanAvatar } from "@/app/components/rayan";
import { SiteHeader } from "@/app/components/site-header";
import { portraitPrices } from "@/lib/portrait/prices";
import { listPortraitsForSession } from "@/lib/portrait/store";
import { messages, siteLocale } from "@/i18n";
import { getSession } from "@/lib/session";
import { listRecordsForSession } from "@/lib/store";

export async function generateMetadata(props: PageProps<"/[lang]/compte">) {
  return { title: messages((await props.params).lang).meta.account };
}

export default async function AccountPage(props: PageProps<"/[lang]/compte">) {
  const locale = siteLocale((await props.params).lang);
  const t = messages(locale).account;
  const session = await getSession();
  const [records, portraits] = session ? await Promise.all([listRecordsForSession(session), listPortraitsForSession(session)]) : [[], []];
  const email = records.find((r) => r.email)?.email;
  const p = messages(locale).portrait;
  // Only a report paid by card gives the portrait deduction
  const bought = records.some((r) => r.payment?.method === "card");
  const prices = await portraitPrices(locale, { bought });

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader locale={locale} />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 pb-16 pt-10">
        <h1 className="font-serif text-[2.3rem] leading-tight">{t.title}</h1>
        {email && <p className="mt-2 text-muted">{t.recognized(email)}</p>}

        <div className="mt-8 overflow-hidden rounded-[28px] border border-line bg-white">
          {records.map((r) => {
            const names = Object.keys(r.participants).slice(0, 3).join(" & ");
            const count = (r.report ? 1 : 0) + r.followUpCount;
            return (
              <Link key={r.id} href={`/${locale}/c/${r.id}`} className="flex items-center gap-4 border-b border-line p-4 transition hover:bg-soft/60">
                <span className="flex -space-x-3">
                  {Object.keys(r.participants)
                    .slice(0, 2)
                    .map((n, i) => (
                      <span
                        key={n}
                        className="flex h-11 w-11 items-center justify-center rounded-full text-[15px] font-bold text-white ring-2 ring-white"
                        style={{ background: ["#20b8a6", "#3b82f6"][i] }}
                      >
                        {n.charAt(0).toUpperCase()}
                      </span>
                    ))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg font-semibold">{names}</span>
                  <span className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${count ? "bg-[#fff3ec] text-accent" : "bg-soft text-muted"}`}>
                    {count ? t.reports(count) : r.preview ? t.preview : t.inProgress}
                  </span>
                </span>
                <span className="text-xl text-muted">›</span>
              </Link>
            );
          })}
          {portraits.map((pt) => (
            <Link key={pt.id} href={`/${locale}/p/${pt.id}`} className="flex items-center gap-4 border-b border-line p-4 transition hover:bg-soft/60">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-lg text-white">✦</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold">
                  {p.accountTitle} · {pt.chats.map((c) => c.label).join(", ")}
                </span>
                <span className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${pt.report ? "bg-[#fff3ec] text-accent" : "bg-soft text-muted"}`}>
                  {pt.report ? t.reports(1) : pt.preview ? t.preview : t.inProgress}
                </span>
              </span>
              <span className="text-xl text-muted">›</span>
            </Link>
          ))}
          <Link href={`/${locale}/portrait/start`} className="group flex items-center gap-4 border-b border-line bg-[#fff3ec] p-4 transition hover:bg-[#ffe9dc]">
            <span className="flex -space-x-2.5" aria-hidden>
              {["#e1306c", "#8b5cf6", "#20b8a6"].map((c) => (
                <span key={c} className="h-9 w-9 rounded-full ring-2 ring-[#fff3ec]" style={{ background: c }} />
              ))}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold">{p.accountTitle}</span>
              <span className="block text-[14px] text-accent">{bought ? p.accountText(prices.report) : p.upsellText}</span>
            </span>
            <span className="text-xl text-accent">›</span>
          </Link>
          <Link href={`/${locale}/start`} className="group flex items-center gap-4 p-4 transition hover:bg-soft/60">
            <RayanAvatar size={44} />
            <span className="flex-1 text-lg font-semibold">{t.newChat}</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-xl text-white transition-transform group-hover:rotate-90">+</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
