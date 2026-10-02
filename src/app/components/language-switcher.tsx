"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import { LOCALE_COOKIE, LOCALE_META, LOCALES, type Locale } from "@/i18n/locales";

/** The proxy reads this cookie: "/" and bare links then open in this language */
function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** Flag pill that opens a small animated panel with the six languages */
export function LanguageSwitcher({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  function choose(next: Locale) {
    setOpen(false);
    if (next === locale) return;
    rememberLocale(next);
    const rest = pathname.split("/").slice(2).join("/");
    router.push(`/${next}${rest ? `/${rest}` : ""}${window.location.search}`);
  }

  const dark = tone === "dark";
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.common.language}
        className={`group flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-3 text-sm font-medium transition ${
          dark ? "border-white/15 bg-white/5 text-white hover:bg-white/10" : "border-line bg-white hover:border-ink/30"
        } ${open ? (dark ? "bg-white/10" : "border-ink/30 shadow-sm") : ""}`}
      >
        <span className={`flex h-7 w-7 items-center justify-center rounded-full text-base ${dark ? "bg-white/10" : "bg-soft"}`}>
          {LOCALE_META[locale].flag}
        </span>
        <span className="uppercase tracking-wide">{locale}</span>
        <svg viewBox="0 0 12 12" className={`h-3 w-3 transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div
        role="listbox"
        aria-label={t.common.language}
        className={`absolute right-0 top-[calc(100%+10px)] z-50 w-60 origin-top-right rounded-3xl border border-line bg-white/95 p-2 text-ink shadow-[0_24px_60px_-12px_rgba(0,0,0,0.25)] backdrop-blur-xl transition duration-200 ${
          open ? "visible scale-100 opacity-100" : "invisible scale-95 opacity-0"
        }`}
      >
        {LOCALES.map((l, i) => {
          const current = l === locale;
          return (
            <button
              key={l}
              type="button"
              role="option"
              aria-selected={current}
              onClick={() => choose(l)}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${current ? "bg-soft" : "hover:bg-soft/70"}`}
              style={{
                transform: open ? "none" : "translateY(6px)",
                opacity: open ? 1 : 0,
                transition: `transform .35s cubic-bezier(.2,.8,.2,1) ${open ? i * 35 : 0}ms, opacity .25s ease ${open ? i * 35 : 0}ms, background-color .15s`,
              }}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-soft text-lg">{LOCALE_META[l].flag}</span>
              <span className="flex-1 text-[15px] font-medium">{LOCALE_META[l].name}</span>
              {current && (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs text-white" aria-hidden>
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
