import Link from "next/link";
import { PortraitUpsell } from "@/app/components/portrait-upsell";
import { RayanAvatar } from "@/app/components/rayan";
import { SiteHeader } from "@/app/components/site-header";
import { messages, siteLocale } from "@/i18n";

// Preview only (portrait-preview branch): the entry points that need a real report or account to show up
export default async function PortraitEntryPreview(props: PageProps<"/[lang]/portrait/apercu">) {
  const locale = siteLocale((await props.params).lang);
  const t = messages(locale);
  const p = t.portrait;
  return (
    <>
      <SiteHeader locale={locale} />
      <main className="mx-auto w-full max-w-xl px-5 pb-20 pt-8">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted">1 · Fin du rapport, client qui a payé par carte</p>
        <PortraitUpsell href={`/${locale}/portrait`} title={p.upsellTitle("Léa")} text={p.upsellText} cta={p.upsellCta} discountNote={p.accountText} discounted />

        <p className="mt-14 text-sm font-semibold uppercase tracking-[0.2em] text-muted">2 · Fin du rapport, code promo ou ancien test</p>
        <PortraitUpsell href={`/${locale}/portrait`} title={p.upsellTitle("Léa")} text={p.upsellText} cta={p.upsellCta} discountNote={p.accountText} discounted={false} />

        <p className="mt-14 text-sm font-semibold uppercase tracking-[0.2em] text-muted">3 · Mon compte</p>
        <div className="mt-4 overflow-hidden rounded-[28px] border border-line bg-white">
          <div className="flex items-center gap-4 border-b border-line p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#20b8a6] font-bold text-white">L</span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">Léa & Sami</span>
              <span className="mt-0.5 inline-block rounded-full bg-[#fff3ec] px-2.5 py-0.5 text-[13px] font-semibold text-accent">{t.account.reports(1)}</span>
            </span>
          </div>
          <Link href={`/${locale}/portrait`} className="flex items-center gap-4 border-b border-line bg-[#fff3ec] p-4">
            <span className="flex -space-x-2.5" aria-hidden>
              {["#e1306c", "#8b5cf6", "#20b8a6"].map((c) => (
                <span key={c} className="h-9 w-9 rounded-full ring-2 ring-[#fff3ec]" style={{ background: c }} />
              ))}
            </span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">{p.accountTitle}</span>
              <span className="block text-[14px] text-accent">{p.accountText}</span>
            </span>
            <span className="text-xl text-accent">›</span>
          </Link>
          <div className="flex items-center gap-4 p-4">
            <RayanAvatar size={44} />
            <span className="flex-1 text-lg font-semibold">{t.account.newChat}</span>
          </div>
        </div>

        <p className="mt-14 text-sm font-semibold uppercase tracking-[0.2em] text-muted">4 · Bas de l&apos;accueil</p>
        <p className="mt-4 text-center text-[15px] text-muted">
          {p.footerLine}{" "}
          <Link href={`/${locale}/portrait`} className="font-semibold text-accent">
            {p.footerLink}
          </Link>
        </p>
      </main>
    </>
  );
}
