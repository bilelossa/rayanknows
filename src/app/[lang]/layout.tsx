import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { I18nProvider } from "@/i18n/client";
import { isLocale, LOCALES, messages } from "@/i18n";
import { creatorsCopy, isCreatorLocale } from "@/i18n/creators";
import { IssueCapture } from "../components/issue-capture";
import { LandingParams } from "../components/landing-params";
import { MetaPixel, RefuseAdCookies } from "../components/meta-pixel";
import { TrybePixel } from "../components/trybe-pixel";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(props: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await props.params;
  const t = messages(lang);
  return {
    title: t.meta.title,
    description: t.meta.description,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
  };
}

export default async function LangLayout(props: LayoutProps<"/[lang]">) {
  const { lang } = await props.params;
  if (!isLocale(lang)) notFound();
  const t = messages(lang);
  return (
    <I18nProvider locale={lang}>
      {props.children}
      <footer className="mt-auto border-t border-line px-5 py-6 text-center text-sm text-muted">
        {t.common.footer}{" "}
        <a href="mailto:support@rayanknows.com" className="underline">
          support@rayanknows.com
        </a>
        <div className="mt-2 text-xs">
          <a href={`/${isCreatorLocale(lang) ? lang : "en"}/creators`} className="underline">
            {creatorsCopy(lang).footerLink}
          </a>
        </div>
        <div className="mt-2 text-xs">
          <RefuseAdCookies />
        </div>
      </footer>
      <MetaPixel />
      <TrybePixel />
      <LandingParams />
      <IssueCapture />
    </I18nProvider>
  );
}
