import Image from "next/image";
import Link from "next/link";
import { messages, siteLocale } from "@/i18n";
import { getSession } from "@/lib/session";
import { LanguageSwitcher } from "../components/language-switcher";
import { RayanAvatar } from "../components/rayan";

export default async function Home(props: PageProps<"/[lang]">) {
  const locale = siteLocale((await props.params).lang);
  const t = messages(locale).home;
  const returning = !!(await getSession());
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-10 pt-8">
      <div className="flex items-center gap-3">
        <RayanAvatar size={40} />
        <span className="flex-1 font-serif text-2xl">Rayan</span>
        {returning && (
          <Link href={`/${locale}/compte`} className="hidden rounded-full border border-line px-4 py-2 text-sm sm:block">
            {t.openAccount}
          </Link>
        )}
        <LanguageSwitcher />
      </div>
      {returning && (
        <Link href={`/${locale}/compte`} className="mt-4 self-end rounded-full border border-line px-4 py-2 text-sm sm:hidden">
          {t.openAccount}
        </Link>
      )}

      <Image src="/rayan/accueil.webp" alt="" width={1200} height={900} priority className="mx-auto mt-6 w-full max-w-sm" />
      <h1 className="mt-4 font-serif text-[3.2rem] leading-[1.02] sm:text-6xl">
        {t.title[0]}
        <br />
        {t.title[1]}
      </h1>
      <p className="mt-5 text-xl leading-relaxed text-muted">{t.lead}</p>

      <Link href={`/${locale}/start`} className="mt-9 rounded-2xl bg-ink px-6 py-4 text-center text-lg font-medium text-white">
        {t.cta}
      </Link>
      <p className="mt-3 text-center text-sm text-muted">{t.reassurance}</p>

      <div className="mt-12 flex flex-wrap gap-2">
        {t.kinds.map((k) => (
          <span key={k} className="rounded-full border border-line px-4 py-2 text-muted">
            {k}
          </span>
        ))}
      </div>
    </main>
  );
}
