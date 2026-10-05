import Link from "next/link";
import { RayanAvatar } from "@/app/components/rayan";
import { SiteHeader } from "@/app/components/site-header";
import { messages, siteLocale } from "@/i18n";
import { portraitPrices } from "@/lib/portrait/prices";
import { PortraitStage, PortraitTitle } from "./stage";

// "Ton portrait": a report about the visitor from 2 to 5 of their conversations. Its own landing page
// (ads, creators, the link at the bottom of the home page) so the home page keeps selling one chat.

export async function generateMetadata(props: PageProps<"/[lang]/portrait">) {
  return { title: messages(siteLocale((await props.params).lang)).portrait.metaTitle };
}

export default async function PortraitPage(props: PageProps<"/[lang]/portrait">) {
  const locale = siteLocale((await props.params).lang);
  const t = messages(locale);
  const p = t.portrait;
  const start = `/${locale}/portrait/start`;
  const prices = await portraitPrices(locale);

  return (
    <>
      <SiteHeader locale={locale} />
      <main className="mx-auto w-full max-w-xl px-5 pb-16">
        <section className="pt-6 text-center">
          <PortraitStage />
          <span className="home-rise mx-auto mt-6 inline-flex items-center gap-2 rounded-full bg-[#fff3ec] px-4 py-1.5 text-sm font-semibold text-accent" style={{ animationDelay: "60ms" }}>
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            {p.badge}
          </span>
          <PortraitTitle />
          <p className="home-rise mx-auto mt-5 max-w-md text-lg leading-relaxed text-muted" style={{ animationDelay: "220ms" }}>
            {p.lead}
          </p>
          <div className="home-rise" style={{ animationDelay: "320ms" }}>
            <Link
              href={start}
              className="cta-shine group relative mt-8 flex items-center justify-center gap-3 overflow-hidden rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white shadow-[0_18px_40px_-14px_rgba(255,90,31,0.75)] transition active:scale-[0.99]"
            >
              {p.cta.replace(/\s*→$/, "")}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent transition-transform duration-300 group-hover:translate-x-1">→</span>
            </Link>
            <p className="mt-3 text-sm text-muted">{p.reassurance}</p>
          </div>
        </section>

        {/* How it works */}
        <section className="mt-16">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.25em] text-accent">{p.howKicker}</p>
          <h2 className="mt-2 text-balance text-center font-serif text-[2.2rem] leading-tight">{p.howTitle}</h2>
          <ol className="mt-7 flex flex-col gap-3">
            {p.steps.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-[24px] border border-line bg-white p-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-bold text-white">{i + 1}</span>
                <span>
                  <span className="block text-lg font-semibold">{s.title}</span>
                  <span className="mt-0.5 block text-muted">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* The six chapters, as a report's table of contents */}
        <section className="mt-16">
          <p className="text-center text-xs font-semibold uppercase tracking-[0.25em] text-accent">{p.chaptersKicker}</p>
          <h2 className="mt-2 text-balance text-center font-serif text-[2.2rem] leading-tight">{p.chaptersTitle}</h2>
          <div className="mt-7 overflow-hidden rounded-[30px] bg-[#faf7f2] p-6">
            <p className="text-[10px] font-bold tracking-[0.25em] text-accent">RAYAN · {p.metaTitle.split(" · ")[0].toUpperCase()}</p>
            <div className="mt-4 flex flex-col">
              {p.chapters.map((c, i) => (
                <div key={c.title} className={`flex items-baseline gap-4 py-3.5 ${i ? "border-t border-black/5" : ""}`}>
                  <span className="w-10 shrink-0 font-serif text-[2rem] italic leading-none text-accent">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <span className="block font-serif text-[1.35rem] leading-tight">{c.title}</span>
                    <span className="mt-0.5 block text-[15px] text-muted">{c.text}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Price */}
        <section className="mt-16">
          <div className="relative overflow-hidden rounded-[30px] bg-ink p-6 text-white">
            <span aria-hidden className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-accent/40 blur-3xl" />
            <p className="relative text-xs font-semibold uppercase tracking-[0.25em] text-accent">{p.priceKicker}</p>
            <p className="relative mt-2 flex flex-wrap items-baseline gap-x-3">
              {prices.full && <s className="font-serif text-2xl text-white/50">{prices.full}</s>}
              <span className={`font-serif text-[3rem] leading-none ${prices.full ? "text-accent" : ""}`}>{prices.portrait}</span>
            </p>
            <ul className="relative mt-5 flex flex-col gap-2">
              {p.priceIncluded.map((x) => (
                <li key={x} className="flex items-center gap-2.5 text-white/85">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px]">✓</span>
                  {x}
                </li>
              ))}
            </ul>
            <p className="relative mt-5 rounded-2xl bg-white/10 px-4 py-3 text-[15px]">💸 {prices.full ? p.accountText(prices.report) : p.priceNote(prices.report)}</p>
            <Link href={start} className="group relative mt-5 flex items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink">
              {p.cta.replace(/\s*→$/, "")}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </div>
        </section>

        {/* The way back to the single-chat report */}
        <Link href={`/${locale}`} className="group mt-4 block rounded-[26px] border border-line bg-white p-5 transition hover:border-ink/30">
          <span className="flex items-center gap-3">
            <RayanAvatar size={40} />
            <span className="text-lg font-semibold">{p.backTitle}</span>
          </span>
          <span className="mt-2 block text-muted">{p.backText}</span>
          <span className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-soft px-4 py-3 font-semibold transition group-hover:bg-ink group-hover:text-white">
            {p.backCta(prices.report)} <span className="text-accent">→</span>
          </span>
        </Link>

        {/* A few questions, as Rayan's answers */}
        <section className="mt-16 flex flex-col gap-3">
          {p.faq.map((f) => (
            <div key={f.q} className="flex flex-col gap-2">
              <p className="self-end rounded-2xl rounded-tr-md bg-bubble-me px-4 py-2.5 font-medium">{f.q}</p>
              <div className="flex items-end gap-2">
                <RayanAvatar size={30} />
                <p className="max-w-[85%] rounded-2xl rounded-bl-md bg-soft px-4 py-2.5 leading-relaxed">{f.a}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-[28px] bg-[#fff3ec] px-6 py-9 text-center">
          <p className="text-balance font-serif text-[2rem] leading-tight">{p.finalTitle}</p>
          <Link href={start} className="group mt-6 flex items-center justify-center gap-3 rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white">
            {p.cta.replace(/\s*→$/, "")}
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent transition-transform group-hover:translate-x-1">→</span>
          </Link>
          <p className="mt-3 text-sm text-muted">{p.reassurance}</p>
        </section>
      </main>
      <style>{`
        .home-rise { animation: home-rise .8s cubic-bezier(.2,.8,.2,1) both }
        @keyframes home-rise { from { opacity: 0; transform: translateY(16px) } }
        .cta-shine::after { content: ""; position: absolute; inset: 0; background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,.22) 50%, transparent 65%); transform: translateX(-100%); animation: cta-shine 3.6s ease-in-out 1.6s infinite }
        @keyframes cta-shine { 0% { transform: translateX(-100%) } 30%, 100% { transform: translateX(100%) } }
        @media (prefers-reduced-motion: reduce) { .home-rise, .cta-shine::after { animation: none } }
      `}</style>
    </>
  );
}
