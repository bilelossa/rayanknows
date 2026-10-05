import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CREATOR_LOCALES, creatorsCopy, isCreatorLocale, pricesFor } from "@/i18n/creators";
import { RayanAvatar } from "../../components/rayan";
import { ApplyForm, InstaGlyph, TikTokIcon } from "./apply-form";

// The creator program's recruiting page: what the deal is, who we want, and the application form.
// English, French and Spanish; the other site languages get the English page.

export async function generateMetadata(props: PageProps<"/[lang]/creators">): Promise<Metadata> {
  const { lang } = await props.params;
  const c = creatorsCopy(lang);
  return {
    title: c.meta.title,
    description: c.meta.description,
    alternates: { languages: Object.fromEntries(CREATOR_LOCALES.map((l) => [l, `/${l}/creators`])) },
    openGraph: { title: c.meta.title, description: c.meta.description },
  };
}

export default async function CreatorsPage(props: PageProps<"/[lang]/creators">) {
  const { lang } = await props.params;
  if (!isCreatorLocale(lang)) redirect("/en/creators");
  const c = creatorsCopy(lang);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <Link href={`/${lang}`} className="flex min-w-0 flex-1 items-center gap-2">
            <RayanAvatar size={34} />
            <span className="whitespace-nowrap font-serif text-[1.25rem] leading-none sm:text-[1.35rem]">Rayan Knows</span>
            <span className="hidden rounded-full bg-accent/10 px-2 py-0.5 text-[12px] font-semibold text-accent min-[400px]:inline">{c.nav.tag}</span>
          </Link>
          <nav className="flex items-center sm:gap-1" aria-label="Language">
            {CREATOR_LOCALES.map((l) => (
              <Link
                key={l}
                href={`/${l}/creators`}
                aria-current={l === lang ? "page" : undefined}
                className={`rounded-full px-1.5 py-1 text-[12px] font-semibold uppercase transition sm:px-2.5 sm:text-[13px] ${l === lang ? "bg-soft text-ink" : "text-muted hover:text-ink"}`}
              >
                {l}
              </Link>
            ))}
          </nav>
          <a href="#apply" className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition active:scale-[0.97]">
            {c.nav.apply}
          </a>
        </div>
      </header>

      <main className="w-full overflow-x-clip pb-20">
        {/* Hero */}
        <section className="relative">
          <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-accent/15 blur-3xl" />
          <div className="relative mx-auto grid max-w-5xl items-center gap-12 px-5 pb-10 pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:pt-16">
            <div className="text-center lg:text-left">
              <p className="cr-rise inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] font-semibold">
                <span className="relative flex h-2 w-2">
                  <span className="cr-ping absolute inline-flex h-full w-full rounded-full bg-[#25d366]" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#25d366]" />
                </span>
                {c.hero.eyebrow}
              </p>
              <h1 className="cr-rise mt-5 text-balance font-serif text-[2.75rem] leading-[1.02] sm:text-[3.6rem]" style={{ animationDelay: "80ms" }}>
                {c.hero.title[0]} <span className="italic text-accent">{c.hero.title[1]}</span>
              </h1>
              <p className="cr-rise mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted lg:mx-0" style={{ animationDelay: "160ms" }}>
                {c.hero.lead}
              </p>
              <div className="cr-rise mt-8 flex flex-col items-center gap-4 lg:items-start" style={{ animationDelay: "240ms" }}>
                <a
                  href="#apply"
                  className="cta-shine group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-2xl bg-ink px-7 py-4 text-lg font-semibold text-white shadow-[0_18px_40px_-14px_rgba(255,90,31,0.75)] transition active:scale-[0.99] sm:w-auto"
                >
                  {c.hero.cta}
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent transition-transform duration-300 group-hover:translate-x-1">→</span>
                </a>
                <ul className="flex flex-wrap justify-center gap-2 lg:justify-start">
                  {c.hero.chips.map((chip) => (
                    <li key={chip} className="rounded-full bg-soft px-3 py-1.5 text-[13px] font-medium">
                      {chip}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <PhoneMock caption={c.hero.caption} report={c.hero.report} sticker={c.hero.sticker} lang={lang} />
          </div>
        </section>

        {/* How it works */}
        <Section id="how" title={c.steps.title}>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {c.steps.items.map((s, i) => (
              <li key={s.title} className="flex gap-4 rounded-3xl border border-line bg-white p-5 sm:block">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold sm:mt-4">{s.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted sm:mt-1.5">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        {/* Pay */}
        <Section title={c.pay.title}>
          <div className="overflow-hidden rounded-[28px] bg-ink p-5 text-white sm:p-8">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {c.pay.cards.map((card, i) => (
                <div key={card.label} className={`rounded-3xl p-5 ${i === 1 ? "bg-accent" : "bg-white/[0.07]"}`}>
                  <p className="font-serif text-[2.4rem] leading-none sm:text-[2.8rem]">{card.amount}</p>
                  <p className="mt-3 font-semibold">{card.label}</p>
                  <p className={`mt-1 text-[14px] leading-snug ${i === 1 ? "text-white/85" : "text-white/60"}`}>{card.note}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-center text-[15px] text-white/70">{c.pay.foot}</p>
          </div>
        </Section>

        {/* No followers + who */}
        <Section>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="relative overflow-hidden rounded-[28px] bg-[#fff3ec] p-7">
              <p className="text-5xl" aria-hidden>
                🌱
              </p>
              <h2 className="mt-4 font-serif text-[2.1rem] leading-tight">{c.followers.title}</h2>
              <p className="mt-3 text-[17px] leading-relaxed text-ink/75">{c.followers.text}</p>
            </div>
            <div className="rounded-[28px] border border-line bg-white p-7">
              <h2 className="font-serif text-[2.1rem] leading-tight">{c.who.title}</h2>
              <ul className="mt-4 flex flex-col gap-3">
                {c.who.items.map((item) => (
                  <li key={item} className="flex gap-3 text-[16px] leading-snug">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#e8f8ee] text-[12px] font-bold text-[#16a34a]">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        {/* Formats + hooks */}
        <Section title={c.formats.title} lead={c.formats.lead}>
          <div className="grid gap-3 md:grid-cols-3">
            {c.formats.items.map((item) => (
              <div key={item.title} className="rounded-3xl border border-line bg-white p-5">
                <p className="text-3xl" aria-hidden>
                  {item.emoji}
                </p>
                <h3 className="mt-3 text-lg font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{item.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-3xl bg-soft p-5 sm:p-6">
            <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-muted">{c.formats.hooksTitle}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {c.formats.hooks.map((hook) => (
                <li key={hook} className="rounded-2xl bg-white px-4 py-2.5 text-[15px] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]">
                  “{hook}”
                </li>
              ))}
            </ul>
          </div>
        </Section>

        {/* Team */}
        <Section>
          <div className="grid items-center gap-8 rounded-[28px] border border-line bg-white p-6 sm:p-8 lg:grid-cols-2">
            <div>
              <h2 className="font-serif text-[2.1rem] leading-tight">{c.team.title}</h2>
              <p className="mt-3 text-[17px] leading-relaxed text-muted">{c.team.text}</p>
            </div>
            <div className="overflow-hidden rounded-3xl border border-line bg-chat">
              <div className="flex items-center gap-3 border-b border-black/5 bg-white px-4 py-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-lg text-white">🎬</span>
                <div>
                  <p className="font-semibold leading-tight">{c.team.group}</p>
                  <p className="text-[13px] leading-tight text-muted">{c.team.members}</p>
                </div>
              </div>
              <div className="flex flex-col gap-2 p-4">
                <div className="flex max-w-[88%] items-end gap-2 self-start">
                  <RayanAvatar size={26} />
                  <p className="rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-[15px] leading-relaxed shadow-[0_1px_1px_rgba(0,0,0,0.08)]">{c.team.bubbles[0]}</p>
                </div>
                <p className="max-w-[80%] self-end rounded-2xl rounded-br-md bg-bubble-me px-3.5 py-2.5 text-[15px] leading-relaxed shadow-[0_1px_1px_rgba(0,0,0,0.08)]">
                  {c.team.bubbles[1]}
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* Rules */}
        <Section title={c.rules.title}>
          <ul className="grid gap-3 md:grid-cols-3">
            {c.rules.items.map((rule, i) => (
              <li key={rule} className="flex gap-3 rounded-3xl bg-soft p-5 text-[15px] leading-relaxed">
                <span className="text-xl" aria-hidden>
                  {["🔒", "🙋‍♀️", "🛡️"][i]}
                </span>
                {rule}
              </li>
            ))}
          </ul>
        </Section>

        {/* Apply */}
        <section id="apply" className="mx-auto max-w-3xl scroll-mt-20 px-5 pt-16">
          <div className="mb-6 text-center">
            <h2 className="font-serif text-[2.6rem] leading-tight">{c.form.title}</h2>
            <p className="mt-2 text-[17px] text-muted">{c.form.lead}</p>
          </div>
          <ApplyForm lang={lang} />
        </section>

        {/* FAQ */}
        <Section title={c.faq.title} narrow>
          <div className="flex flex-col gap-2">
            {c.faq.items.map((item) => (
              <details key={item.q} className="group rounded-2xl border border-line bg-white px-5 open:shadow-[0_10px_30px_-20px_rgba(0,0,0,0.3)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-soft text-lg leading-none transition group-open:rotate-45">+</span>
                </summary>
                <p className="pb-5 text-[15px] leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* Final call */}
        <section className="mx-auto max-w-3xl px-5 pt-16">
          <div className="relative overflow-hidden rounded-[28px] bg-ink px-6 py-10 text-center text-white">
            <div aria-hidden className="absolute inset-x-0 -top-24 mx-auto h-48 w-72 rounded-full bg-accent/35 blur-3xl" />
            <Image src="/rayan/lecture.webp" alt="" width={120} height={120} className="relative mx-auto h-[120px] w-[120px] rounded-full bg-white object-cover" />
            <p className="relative mt-5 text-balance font-serif text-[2rem] leading-tight">{c.final.title}</p>
            <a
              href="#apply"
              className="group relative mx-auto mt-6 flex max-w-sm items-center justify-center gap-3 rounded-2xl bg-white px-6 py-4 text-lg font-semibold text-ink transition active:scale-[0.99]"
            >
              {c.final.cta}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white transition-transform duration-300 group-hover:translate-x-1">→</span>
            </a>
          </div>
        </section>
      </main>

      <style>{`
        html { scroll-behavior: smooth }
        .cr-rise { animation: cr-rise .6s cubic-bezier(.2,.8,.2,1) both }
        @keyframes cr-rise { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: none } }
        .cr-pop { animation: cr-pop .5s cubic-bezier(.2,1.3,.4,1) both }
        @keyframes cr-pop { from { opacity: 0; transform: scale(.94) } to { opacity: 1; transform: none } }
        .cr-ping { animation: cr-ping 1.6s cubic-bezier(0,0,.2,1) infinite }
        @keyframes cr-ping { 75%, 100% { transform: scale(2.2); opacity: 0 } }
        .cr-float { animation: cr-float 5s ease-in-out infinite }
        .cr-float-slow { animation: cr-float 6.5s ease-in-out infinite reverse }
        @keyframes cr-float { 50% { transform: translateY(-10px) } }
        .cr-heart { animation: cr-heart 1.8s ease-in-out infinite }
        @keyframes cr-heart { 0%, 100% { transform: scale(1) } 15% { transform: scale(1.25) } 30% { transform: scale(1) } }
        .cr-scroll { animation: cr-scroll 9s cubic-bezier(.6,0,.4,1) infinite }
        @keyframes cr-scroll { 0%, 35% { transform: none } 50%, 80% { transform: translateY(-30px) } 95%, 100% { transform: none } }
        .cta-shine::after { content: ""; position: absolute; inset: 0; background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,.22) 50%, transparent 65%); transform: translateX(-100%); animation: cta-shine 3.6s ease-in-out 1.6s infinite }
        @keyframes cta-shine { 0% { transform: translateX(-100%) } 40%, 100% { transform: translateX(100%) } }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto }
          .cta-shine::after { animation: none }
          .cr-rise, .cr-pop, .cr-ping, .cr-float, .cr-float-slow, .cr-heart, .cr-scroll { animation: none }
        }
      `}</style>
    </>
  );
}

function Section({ id, title, lead, narrow, children }: { id?: string; title?: string; lead?: string; narrow?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={`mx-auto px-5 pt-16 ${narrow ? "max-w-3xl" : "max-w-5xl"}`}>
      {title && <h2 className="text-center font-serif text-[2.4rem] leading-tight sm:text-[2.8rem]">{title}</h2>}
      {lead && <p className="mx-auto mt-3 max-w-2xl text-center text-[17px] leading-relaxed text-muted">{lead}</p>}
      <div className={title ? "mt-8" : ""}>{children}</div>
    </section>
  );
}

/** A creator's TikTok as it would look: the hook on top, the report on screen, a payment landing next to it */
function PhoneMock({ caption, report, sticker, lang }: { caption: string; report: string[]; sticker: string; lang: string }) {
  const weekly = pricesFor(lang).weeklyPay;
  const paid = lang === "en" ? `$${weekly}.00` : `${weekly},00 €`;
  return (
    <div className="relative mx-auto w-full max-w-[330px]" aria-hidden>
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[38px] border-[7px] border-ink bg-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.55)]">
        {/* The "video": someone reacting to Rayan's report, in warm selfie light */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#ff7a40_0%,#ffa274_28%,#ffe3d4_46%,#ffffff_58%)]" />
        <Image src="/rayan/lecture.webp" alt="" width={640} height={640} priority className="absolute bottom-0 left-1/2 w-[118%] max-w-none -translate-x-1/2" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute inset-x-0 top-0 flex justify-center gap-5 pt-4 text-[13px] font-semibold text-white/75 [text-shadow:0_1px_2px_rgba(0,0,0,.3)]">
          <span>Following</span>
          <span className="text-white">For You</span>
        </div>
        <p className="absolute inset-x-5 top-12 mx-auto w-fit rounded-lg bg-white px-2.5 py-1.5 text-center text-[15px] font-bold leading-snug text-ink shadow">
          {caption}
        </p>
        <div className="absolute left-4 right-4 top-[29%] h-[108px] overflow-hidden rounded-2xl bg-white/95 p-3 shadow-xl backdrop-blur">
          <div className="cr-scroll">
            <div className="flex items-center gap-2">
              <RayanAvatar size={22} />
              <span className="font-serif text-[16px] leading-none">Rayan</span>
            </div>
            <div className="mt-2 flex flex-col gap-1.5 text-[13px] leading-snug">
              {report.map((line) => (
                <p key={line} className="rounded-xl bg-soft px-2.5 py-1.5">
                  {line}
                </p>
              ))}
            </div>
          </div>
        </div>
        {/* TikTok's right rail */}
        <div className="absolute bottom-20 right-2.5 flex flex-col items-center gap-3.5 text-white [text-shadow:0_1px_3px_rgba(0,0,0,.5)]">
          <span className="flex flex-col items-center text-[11px] font-semibold">
            <span className="cr-heart text-[24px] leading-none">❤️</span>48.2K
          </span>
          <span className="flex flex-col items-center text-[11px] font-semibold">
            <span className="text-[22px] leading-none">💬</span>1,204
          </span>
          <span className="flex flex-col items-center text-[11px] font-semibold">
            <span className="text-[22px] leading-none">↗️</span>3,310
          </span>
        </div>
        <div className="absolute bottom-5 left-4 right-14 text-white">
          <p className="text-[14px] font-bold">@you</p>
          <p className="mt-0.5 truncate text-[12.5px] leading-snug text-white/85">rayanknows.com #ad #situationship</p>
        </div>
      </div>

      {/* Payment notification */}
      <div className="cr-float absolute -left-5 top-[55%] flex w-max items-center gap-2.5 rounded-2xl bg-white/95 p-3 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.45)] backdrop-blur sm:-left-16">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#9fe870] text-lg">💸</span>
        <span className="text-[12.5px] leading-tight">
          <span className="block font-semibold">+{paid}</span>
          <span className="whitespace-nowrap text-muted">Rayan Knows · Creators</span>
        </span>
      </div>
      {/* Bonus sticker */}
      <div className="cr-float-slow absolute -right-3 top-[22%] rotate-6 whitespace-nowrap rounded-2xl bg-accent px-3.5 py-2 text-[15px] font-bold text-white shadow-[0_18px_40px_-16px_rgba(255,90,31,0.8)] sm:-right-10">
        {sticker} 🔥
      </div>
      {/* Platforms */}
      <div className="absolute -bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.35)]">
        <TikTokIcon className="h-[18px] w-[18px]" />
        <span className="h-4 w-px bg-line" />
        <InstaGlyph className="h-[18px] w-[18px]" />
        <span className="whitespace-nowrap text-[13px] font-semibold">TikTok + Reels</span>
      </div>
    </div>
  );
}
