import Link from "next/link";
import { messages, siteLocale } from "@/i18n";
import { getSession } from "@/lib/session";
import { listPublicReviews } from "@/lib/store";
import { LanguageSwitcher } from "../components/language-switcher";
import { RayanAvatar } from "../components/rayan";
import { Demo } from "./landing/demo";
import { Faq } from "./landing/faq";
import { InstagramIcon } from "./landing/demo";
import { HeroArt, Marquee } from "./landing/hero-art";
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
          <RayanAvatar size={36} />
          <span className="flex-1 font-serif text-2xl">Rayan</span>
          {session && (
            <Link href={path("/compte")} className="whitespace-nowrap rounded-full border border-line px-3.5 py-2 text-sm transition hover:border-ink/30">
              {t.footer.account}
            </Link>
          )}
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-5 pb-16">
        <section className="pt-12 text-center">
          <HeroArt />
          <Link
            href={path("/start")}
            className="home-rise new-badge mx-auto mt-7 inline-flex items-center gap-2 rounded-full p-[2px] text-sm font-semibold"
            style={{ animationDelay: "60ms" }}
          >
            <span className="flex items-center gap-2 rounded-full bg-white px-4 py-1.5">
              <InstagramIcon className="h-5 w-5" />
              {t.home.newBadge}
            </span>
          </Link>
          <h1 className="home-rise mt-5 text-balance font-serif text-[2.55rem] leading-[1.04] sm:text-[3.6rem]" style={{ animationDelay: "120ms" }}>
            {t.home.title[0]}
            <br />
            {t.home.title[1]}
          </h1>
          <p className="home-rise mx-auto mt-5 max-w-md text-lg leading-relaxed text-muted" style={{ animationDelay: "220ms" }}>
            {t.home.lead}
          </p>
          <div className="home-rise" style={{ animationDelay: "320ms" }}>
            <Link
              href={path("/start")}
              className="group mt-8 flex items-center justify-center gap-2 rounded-2xl bg-ink px-6 py-4 text-lg font-medium text-white shadow-[0_14px_34px_-12px_rgba(255,90,31,0.65)] transition active:scale-[0.99]"
            >
              {t.home.cta.replace(/\s*→$/, "")}
              <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
            </Link>
            <p className="mt-3 text-sm text-muted">{t.home.reassurance}</p>
          </div>
          <div className="home-rise mt-8" style={{ animationDelay: "420ms" }}>
            <Marquee items={t.home.kinds} />
          </div>
        </section>

        <section className="home-rise mt-10" style={{ animationDelay: "520ms" }}>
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
          <h2 className="mb-6 text-center text-[2rem] font-semibold">{t.landing.faqTitle}</h2>
          <Faq />
        </section>

        <section className="mt-20 overflow-hidden rounded-[28px] bg-ink px-6 py-10 text-center text-white">
          <div className="mx-auto mb-5 w-fit">
            <RayanAvatar size={64} />
          </div>
          <p className="text-balance font-serif text-[2rem] leading-tight">{t.landing.finalTitle}</p>
          <Link href={path("/start")} className="mt-7 block rounded-2xl bg-white px-6 py-4 text-lg font-medium text-ink transition active:scale-[0.99]">
            {t.home.cta}
          </Link>
          <p className="mt-3 text-sm text-white/55">{t.home.reassurance}</p>
        </section>

        <nav className="mt-14 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted">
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
        @media (prefers-reduced-motion: reduce) { .home-rise { animation: none } }
      `}</style>
    </>
  );
}
