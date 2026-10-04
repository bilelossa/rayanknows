import Link from "next/link";
import { messages, siteLocale } from "@/i18n";
import { getSession } from "@/lib/session";
import { listPublicReviews } from "@/lib/store";
import { LanguageSwitcher } from "../components/language-switcher";
import { RayanAvatar } from "../components/rayan";
import { Demo, InstagramIcon } from "./landing/demo";
import { Faq } from "./landing/faq";
import { FinalCta } from "./landing/final-cta";
import { HeroStage, HeroTitle, KindRotator } from "./landing/hero";
import { Testimonials } from "./landing/testimonials";
import { Why } from "./landing/why";

/** The reviews section only appears once there are enough real, approved reviews */
const MIN_REVIEWS = 3;

export default async function Home(props: PageProps<"/[lang]">) {
  const locale = siteLocale((await props.params).lang);
  const t = messages(locale);
  const [session, reviews] = await Promise.all([getSession(), listPublicReviews().catch(() => [])]);
  // Reviews written in the visitor's language first
  const ordered = [...reviews.filter((r) => r.lang === locale), ...reviews.filter((r) => r.lang !== locale)];
  const path = (p: string) => `/${locale}${p}`;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-5 py-3">
          <span className="relative shrink-0">
            <RayanAvatar size={38} />
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#25d366]" />
          </span>
          <span className="flex-1 leading-tight">
            <span className="block font-serif text-[1.45rem] leading-none">Rayan</span>
            <span className="block whitespace-nowrap text-[12px] text-muted">{t.home.online}</span>
          </span>
          {session && (
            <Link
              href={path("/compte")}
              aria-label={t.footer.account}
              className="flex h-10 w-10 items-center justify-center whitespace-nowrap rounded-full border border-line text-sm transition hover:border-ink/30 sm:h-auto sm:w-auto sm:px-3.5 sm:py-2"
            >
              <svg viewBox="0 0 20 20" className="h-[18px] w-[18px] sm:hidden" aria-hidden>
                <circle cx="10" cy="7" r="3.4" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M3.5 17c.9-3.2 3.4-4.8 6.5-4.8s5.6 1.6 6.5 4.8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <span className="hidden sm:inline">{t.footer.account}</span>
            </Link>
          )}
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-5 pb-16">
        <section className="pt-6 text-center">
          <HeroStage />
          <Link
            href={path("/start")}
            className="home-rise new-badge mx-auto mt-6 inline-flex items-center gap-2 rounded-full p-[2px] text-sm font-semibold"
            style={{ animationDelay: "60ms" }}
          >
            <span className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5">
              <InstagramIcon className="h-5 w-5" />
              {t.home.newBadge}
            </span>
          </Link>
          <HeroTitle />
          <p className="home-rise mx-auto mt-5 max-w-md text-lg leading-relaxed text-muted" style={{ animationDelay: "220ms" }}>
            {t.home.lead}
          </p>
          <div className="home-rise" style={{ animationDelay: "320ms" }}>
            <Link
              href={path("/start")}
              className="cta-shine group relative mt-8 flex items-center justify-center gap-3 overflow-hidden rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white shadow-[0_18px_40px_-14px_rgba(255,90,31,0.75)] transition active:scale-[0.99]"
            >
              {t.home.cta.replace(/\s*→$/, "")}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent transition-transform duration-300 group-hover:translate-x-1">→</span>
            </Link>
            <p className="mt-3 text-sm text-muted">{t.home.reassurance}</p>
          </div>
          <div className="home-rise mt-7" style={{ animationDelay: "420ms" }}>
            <KindRotator />
          </div>
        </section>

        <section className="home-rise mt-16" style={{ animationDelay: "520ms" }}>
          <Demo />
        </section>

        <section className="mt-20">
          <Why />
        </section>

        {ordered.length >= MIN_REVIEWS && (
          <section className="mt-20">
            <h2 className="mb-6 text-center text-[2rem] font-semibold">{t.landing.reviewsTitle}</h2>
            <Testimonials
              reviews={ordered.map((r) => ({ id: r.id, name: r.name, country: r.country, kind: r.kind, rating: r.rating, text: r.text }))}
            />
          </section>
        )}

        <section id="faq" className="mt-20 scroll-mt-24">
          <h2 className="mb-6 text-center font-serif text-[2.3rem] leading-tight">{t.landing.faqTitle}</h2>
          <Faq />
        </section>

        <section className="mt-16">
          <FinalCta />
        </section>

        <p className="mt-12 text-center text-[15px] text-muted">
          {t.portrait.footerLine}{" "}
          <Link href={path("/portrait")} className="font-semibold text-accent underline-offset-4 hover:underline">
            {t.portrait.footerLink}
          </Link>
        </p>

        <nav className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted">
          <Link href={path("")}>{t.footer.home}</Link>
          <Link href={path("/compte")}>{t.footer.account}</Link>
          <a href="#faq">{t.footer.faq}</a>
          <a href="mailto:support@rayanknows.com">{t.footer.support}</a>
        </nav>
        <p className="mt-4 text-center text-sm text-muted">
          © {new Date().getFullYear()} {t.footer.rights}
        </p>
      </main>

      <style>{`
        .home-rise { animation: home-rise .8s cubic-bezier(.2,.8,.2,1) both }
        .new-badge { background: linear-gradient(90deg, #f9a03f, #e1306c, #833ab4, #f9a03f); background-size: 300% 100%; animation: home-rise .8s cubic-bezier(.2,.8,.2,1) both, badge-shine 6s linear infinite }
        @keyframes badge-shine { to { background-position: 300% 0 } }
        @keyframes home-rise { from { opacity: 0; transform: translateY(16px) } }
        .cta-shine::after { content: ""; position: absolute; inset: 0; background: linear-gradient(105deg, transparent 35%, rgba(255,255,255,.22) 50%, transparent 65%); transform: translateX(-100%); animation: cta-shine 3.6s ease-in-out 1.6s infinite }
        @keyframes cta-shine { 0% { transform: translateX(-100%) } 30%, 100% { transform: translateX(100%) } }
        @media (prefers-reduced-motion: reduce) { .home-rise, .cta-shine::after { animation: none } }
      `}</style>
    </>
  );
}
