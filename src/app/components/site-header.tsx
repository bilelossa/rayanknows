import Link from "next/link";
import { RayanAvatar } from "./rayan";

/** Rayan's avatar + name, back to the home page (report pages, shared reports) */
export function SiteHeader({ locale }: { locale: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-xl items-center px-5 py-3">
        <Link href={`/${locale}`} className="flex items-center gap-3 transition-opacity hover:opacity-80" aria-label="Rayan">
          <RayanAvatar size={34} />
          <span className="font-serif text-2xl">Rayan</span>
        </Link>
      </div>
    </header>
  );
}
