"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { countWords, creatorsCopy, FOLLOWER_OPTIONS, LANGUAGE_OPTIONS, normalizeWhatsapp, PROGRAM, type CreatorLocale } from "@/i18n/creators";

type Field = "firstName" | "email" | "whatsapp" | "country" | "languages" | "handles" | "followers" | "pitch" | "adult" | "consent";
type ErrorKey = keyof ReturnType<typeof creatorsCopy>["form"]["errors"];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ORDER: Field[] = ["firstName", "email", "whatsapp", "country", "languages", "handles", "followers", "pitch", "adult", "consent"];

/** The application form: checked here first (same rules as the API), then sent to /api/creators/apply */
export function ApplyForm({ lang }: { lang: CreatorLocale }) {
  const f = creatorsCopy(lang).form;
  const [v, setV] = useState({
    firstName: "",
    email: "",
    whatsapp: "",
    country: "",
    languages: [lang] as string[],
    tiktok: "",
    instagram: "",
    followers: "",
    pitch: "",
    adult: false,
    consent: false,
    website: "",
  });
  const [errors, setErrors] = useState<Partial<Record<Field, ErrorKey>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [failure, setFailure] = useState<ErrorKey | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const words = useMemo(() => countWords(v.pitch), [v.pitch]);

  const set = <K extends keyof typeof v>(key: K, value: (typeof v)[K]) => {
    setV((x) => ({ ...x, [key]: value }));
    const field = (key === "tiktok" || key === "instagram" ? "handles" : key) as Field;
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  function check() {
    const e: Partial<Record<Field, ErrorKey>> = {};
    if (!v.firstName.trim()) e.firstName = "required";
    if (!EMAIL.test(v.email.trim())) e.email = v.email.trim() ? "email" : "required";
    if (!normalizeWhatsapp(v.whatsapp)) e.whatsapp = "whatsapp";
    if (!v.country.trim()) e.country = "required";
    if (!v.languages.length) e.languages = "languages";
    if (!v.tiktok.trim() && !v.instagram.trim()) e.handles = "handle";
    if (!v.followers) e.followers = "required";
    if (words < 8) e.pitch = "pitchShort";
    else if (words > PROGRAM.pitchMaxWords) e.pitch = "pitchLong";
    if (!v.adult) e.adult = "adult";
    if (!v.consent) e.consent = "consent";
    return e;
  }

  function focusFirst(e: Partial<Record<Field, ErrorKey>>) {
    const first = ORDER.find((k) => e[k]);
    if (!first) return;
    const el = root.current?.querySelector<HTMLElement>(`[data-field="${first}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFailure(null);
    const e = check();
    setErrors(e);
    if (Object.keys(e).length) return focusFirst(e);
    setStatus("sending");
    try {
      const res = await fetch("/api/creators/apply", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...v, lang }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; fields?: Partial<Record<Field, ErrorKey>> };
      if (res.ok && body.ok) {
        setStatus("done");
        requestAnimationFrame(() => root.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
        return;
      }
      setStatus("idle");
      if (body.fields) {
        setErrors(body.fields);
        focusFirst(body.fields);
      } else setFailure(body.error === "rateLimited" ? "rateLimited" : "generic");
    } catch {
      setStatus("idle");
      setFailure("generic");
    }
  }

  const success = (
    <div className="cr-pop rounded-[28px] border border-line bg-white p-7 text-center shadow-[0_24px_60px_-34px_rgba(0,0,0,0.35)] sm:p-10">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f8ee] text-3xl">✓</div>
      <h3 className="mt-5 font-serif text-[2rem] leading-tight">{f.successTitle(v.firstName.trim().split(" ")[0])}</h3>
      <p className="mx-auto mt-3 max-w-md text-[17px] leading-relaxed text-muted">{f.successText}</p>
      <Link
        href={`/${lang}/start`}
        className="group mt-7 inline-flex items-center gap-3 rounded-2xl bg-ink px-6 py-3.5 font-semibold text-white transition active:scale-[0.99]"
      >
        {creatorsCopy(lang).email.cta}
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-sm transition-transform group-hover:translate-x-1">→</span>
      </Link>
    </div>
  );

  const sending = status === "sending";
  const form = (
    <form
      onSubmit={submit}
      noValidate
      className="rounded-[28px] border border-line bg-white p-5 shadow-[0_24px_60px_-34px_rgba(0,0,0,0.35)] sm:p-8"
    >
      {/* Honeypot: hidden from people, filled by bots */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={v.website}
        onChange={(e) => set("website", e.target.value)}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <Row field="firstName" label={f.firstName} error={errors.firstName && f.errors[errors.firstName]}>
          <input className={input(errors.firstName)} value={v.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" maxLength={60} />
        </Row>
        <Row field="email" label={f.email} hint={f.emailHint} error={errors.email && f.errors[errors.email]}>
          <input className={input(errors.email)} type="email" inputMode="email" value={v.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" maxLength={200} />
        </Row>
        <Row field="whatsapp" label={f.whatsapp} hint={f.whatsappHint} error={errors.whatsapp && f.errors[errors.whatsapp]}>
          <input
            className={input(errors.whatsapp)}
            type="tel"
            inputMode="tel"
            value={v.whatsapp}
            onChange={(e) => set("whatsapp", e.target.value)}
            placeholder={f.whatsappPlaceholder}
            autoComplete="tel"
            maxLength={30}
          />
        </Row>
        <Row field="country" label={f.country} error={errors.country && f.errors[errors.country]}>
          <input className={input(errors.country)} value={v.country} onChange={(e) => set("country", e.target.value)} autoComplete="country-name" maxLength={60} />
        </Row>
        <Row field="languages" label={f.languages} error={errors.languages && f.errors[errors.languages]}>
          <div className="flex flex-wrap gap-2">
            {LANGUAGE_OPTIONS.map((l) => {
              const on = v.languages.includes(l);
              return (
                <button
                  key={l}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set("languages", on ? v.languages.filter((x) => x !== l) : [...v.languages, l])}
                  className={pill(on)}
                >
                  {on && <span aria-hidden>✓ </span>}
                  {f.languageNames[l]}
                </button>
              );
            })}
          </div>
        </Row>
      </div>

      <div className="mt-5" data-field="handles">
        <div className="grid gap-5 sm:grid-cols-2">
          <Row label={f.tiktok}>
            <Prefixed icon={<TikTokIcon className="h-[18px] w-[18px]" />} error={!!errors.handles}>
              <input
                className="w-full bg-transparent py-3 pr-4 outline-none"
                value={v.tiktok}
                onChange={(e) => set("tiktok", e.target.value)}
                placeholder={f.handlePlaceholder}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={80}
              />
            </Prefixed>
          </Row>
          <Row label={f.instagram}>
            <Prefixed icon={<InstaGlyph className="h-[18px] w-[18px]" />} error={!!errors.handles}>
              <input
                className="w-full bg-transparent py-3 pr-4 outline-none"
                value={v.instagram}
                onChange={(e) => set("instagram", e.target.value)}
                placeholder={f.handlePlaceholder}
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={80}
              />
            </Prefixed>
          </Row>
        </div>
        <Message hint={f.handlesHint} error={errors.handles && f.errors[errors.handles]} />
      </div>

      <div className="mt-5">
        <Row field="followers" label={f.followers} error={errors.followers && f.errors[errors.followers]}>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={f.followers}>
            {FOLLOWER_OPTIONS.map((o) => (
              <button key={o} type="button" role="radio" aria-checked={v.followers === o} onClick={() => set("followers", o)} className={pill(v.followers === o)}>
                {f.followerNames[o]}
              </button>
            ))}
          </div>
        </Row>
      </div>

      <div className="mt-5">
        <Row field="pitch" label={f.pitch} error={errors.pitch && f.errors[errors.pitch]} aside={<span className={words > PROGRAM.pitchMaxWords ? "text-[#d33]" : ""}>{f.words(words)}</span>}>
          <textarea
            className={`${input(errors.pitch)} min-h-[150px] resize-y leading-relaxed`}
            value={v.pitch}
            onChange={(e) => set("pitch", e.target.value)}
            placeholder={f.pitchPlaceholder}
            maxLength={3000}
          />
        </Row>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <Check field="adult" checked={v.adult} onChange={(x) => set("adult", x)} label={f.adult} error={errors.adult && f.errors[errors.adult]} />
        <Check field="consent" checked={v.consent} onChange={(x) => set("consent", x)} label={f.consent} error={errors.consent && f.errors[errors.consent]} />
      </div>

      {failure && <p className="mt-5 rounded-2xl bg-[#fdecec] px-4 py-3 text-[15px] text-[#b42318]">{f.errors[failure]}</p>}

      <button
        type="submit"
        disabled={sending}
        className="cta-shine group relative mt-6 flex w-full items-center justify-center gap-3 overflow-hidden rounded-2xl bg-ink px-6 py-4 text-lg font-semibold text-white shadow-[0_18px_40px_-14px_rgba(255,90,31,0.75)] transition active:scale-[0.99] disabled:opacity-70"
      >
        {sending ? f.sending : f.submit}
        {!sending && <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent transition-transform duration-300 group-hover:translate-x-1">→</span>}
      </button>
    </form>
  );

  return (
    <div ref={root} className="scroll-mt-24">
      {status === "done" ? success : form}
    </div>
  );
}

const input = (error?: string) =>
  `w-full rounded-2xl border bg-soft px-4 py-3 text-[16px] outline-none transition placeholder:text-muted/70 focus:bg-white ${
    error ? "border-[#e5484d] focus:border-[#e5484d]" : "border-transparent focus:border-ink/25"
  }`;

const pill = (on: boolean) =>
  `rounded-full border px-3.5 py-2 text-[14px] font-medium transition active:scale-[0.97] ${
    on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink/30"
  }`;

function Row({
  field,
  label,
  hint,
  error,
  aside,
  children,
}: {
  field?: Field;
  label: string;
  hint?: string;
  error?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div data-field={field} className="flex flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-3 text-[14px] font-semibold">
        {label}
        {aside && <span className="text-[13px] font-normal text-muted">{aside}</span>}
      </span>
      {children}
      <Message hint={hint} error={error} />
    </div>
  );
}

function Message({ hint, error }: { hint?: string; error?: string }) {
  if (error) return <span className="text-[13px] font-medium text-[#d33]">{error}</span>;
  return hint ? <span className="text-[13px] text-muted">{hint}</span> : null;
}

function Prefixed({ icon, error, children }: { icon: React.ReactNode; error: boolean; children: React.ReactNode }) {
  return (
    <label
      className={`flex items-center gap-2.5 rounded-2xl border bg-soft pl-4 text-[16px] transition focus-within:bg-white ${
        error ? "border-[#e5484d]" : "border-transparent focus-within:border-ink/25"
      }`}
    >
      <span className="shrink-0 text-ink/70">{icon}</span>
      {children}
    </label>
  );
}

function Check({ field, checked, onChange, label, error }: { field: Field; checked: boolean; onChange: (v: boolean) => void; label: string; error?: string }) {
  return (
    <div data-field={field}>
      <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span
          aria-hidden
          className={`mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border-2 text-[13px] font-bold transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 ${
            checked ? "border-ink bg-ink text-white" : error ? "border-[#e5484d] bg-white" : "border-ink/25 bg-white"
          }`}
        >
          {checked ? "✓" : ""}
        </span>
        <span>{label}</span>
      </label>
      {error && <p className="ml-[34px] mt-1 text-[13px] font-medium text-[#d33]">{error}</p>}
    </div>
  );
}

export function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
    </svg>
  );
}

export function InstaGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
