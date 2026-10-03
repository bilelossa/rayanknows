import Link from "next/link";
import { messages, siteLocale } from "@/i18n";
import { RayanAvatar } from "./rayan";

/** Rayan as a chat contact (avatar, online dot, "online · reads everything"), back to the home page */
export function SiteHeader({ locale }: { locale: string }) {
  const t = messages(siteLocale(locale));
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-center px-5 py-3">
        <Link href={`/${locale}`} className="flex items-center gap-3 transition-opacity hover:opacity-80" aria-label="Rayan">
          <span className="relative shrink-0">
            <RayanAvatar size={38} />
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#25d366]" />
          </span>
          <span className="leading-tight">
            <span className="block font-serif text-[1.45rem] leading-none">Rayan</span>
            <span className="block whitespace-nowrap text-[12px] text-muted">{t.home.online}</span>
          </span>
        </Link>
      </div>
    </header>
  );
}
