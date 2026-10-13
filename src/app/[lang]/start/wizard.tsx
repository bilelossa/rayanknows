"use client";

import { useMemo, useRef, useState } from "react";
import { FlowAnswers, FlowButton, FlowHeader, RayanSays } from "@/app/components/flow";
import { Avatar, colorFor, CountUp } from "@/app/components/motion";
import { RayanAvatar } from "@/app/components/rayan";
import { useI18n } from "@/i18n/client";
import { Rich } from "@/i18n/rich";
import type { Archive } from "@/lib/chat/archive";
import { instagramBundle, MIN_MESSAGES, ownerAlias, type InstagramThread } from "@/lib/chat/instagram";
import { ExportError, loadExport, readFolderUpload, readUpload, type Upload } from "@/lib/chat/load";
import { computeStats, type ChatStats } from "@/lib/chat/stats";
import { renameParticipants, suggestedName } from "@/lib/chat/rename";
import { OFFERED_REPORT_LANGS, type ChatKind, type ParsedChat, type ReportLang } from "@/lib/chat/types";
import { InstagramIcon, WhatsAppIcon } from "../landing/demo";
import { ComeBack } from "./come-back";
import { InAppTip, useInApp } from "./in-app-tip";
import { Story } from "./story";
import { fileFacts, logIssue } from "@/lib/client-issues";

const KINDS: { id: ChatKind; emoji: string; bg: string; fg: string; tilt: number }[] = [
  { id: "couple", emoji: "💘", bg: "#ffd0dc", fg: "#7a0f33", tilt: -8 },
  { id: "group", emoji: "🎉", bg: "#fde8a8", fg: "#4a3a00", tilt: 6 },
  { id: "friend", emoji: "🤝", bg: "#bff0de", fg: "#0f3d32", tilt: -4 },
  { id: "family", emoji: "🏡", bg: "#ffd3b5", fg: "#6b2c00", tilt: 5 },
  { id: "work", emoji: "💼", bg: "#dccbff", fg: "#3b1f7a", tilt: -6 },
  { id: "other", emoji: "✨", bg: "#ece9e5", fg: "#2b2b2b", tilt: 8 },
];

const REPORT_FLAGS: Record<ReportLang, string> = { fr: "🇫🇷", en: "🇬🇧", es: "🇪🇸", pt: "🇧🇷", it: "🇮🇹", de: "🇩🇪", tr: "🇹🇷", ar: "🇲🇦" };

/** Report languages, named in the site language ("Englisch", "Inglés"…), the site's own first */
export function reportLangs(intl: string, current: ReportLang) {
  const names = new Intl.DisplayNames([intl], { type: "language" });
  const label = (l: ReportLang) => {
    const name = names.of(l) ?? l;
    return name.charAt(0).toLocaleUpperCase(intl) + name.slice(1);
  };
  return [current, ...OFFERED_REPORT_LANGS.filter((l) => l !== current)].map((id) => ({ id, flag: REPORT_FLAGS[id], label: label(id) }));
}

const STEPS = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Draft = {
  file: File;
  chat: ParsedChat;
  stats: ChatStats;
  kind: ChatKind;
  me: string | null;
  lang: ReportLang;
  note: string;
  email: string;
  /** original alias -> cleaned name, re-applied by the server on the uploaded file */
  names: Record<string, string>;
};

export function Wizard() {
  const { locale, t, intl } = useI18n();
  const w = t.wizard;
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState<ChatKind | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rawChat, setRawChat] = useState<ParsedChat | null>(null);
  /** original alias -> name typed in "Mets les noms au propre" */
  const [names, setNames] = useState<Record<string, string>>({});
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const [lang, setLang] = useState<ReportLang>(locale);
  const langs = useMemo(() => reportLangs(intl, locale), [intl, locale]);
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  /** Instagram export: conversations to pick from */
  const [threads, setThreads] = useState<InstagramThread[] | null>(null);
  const igZip = useRef<Archive | null>(null);
  /** The Instagram account holder, then their alias once a conversation is picked (pre-selected in "who are you") */
  const igOwner = useRef<string | null>(null);
  const ownerRaw = useRef<string | null>(null);
  const [guide, setGuide] = useState<"whatsapp" | "instagram">("whatsapp");
  const input = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const inApp = useInApp();

  // Everything after the rename step sees the cleaned names
  const chat = useMemo(() => (rawChat ? renameParticipants(rawChat, names).chat : null), [rawChat, names]);
  const stats = useMemo<ChatStats | null>(() => (chat ? computeStats(chat) : null), [chat]);
  const rawStats = useMemo<ChatStats | null>(() => (rawChat ? computeStats(rawChat) : null), [rawChat]);
  const order = useMemo(() => stats?.participants.map((p) => p.alias) ?? [], [stats]);

  async function pick(f: File | undefined) {
    if (f) await load(() => readUpload(f), fileFacts(f));
  }

  /** Unzipped Instagram export (Safari on Mac unzips downloads): only its .json files matter */
  async function pickFolder(files: { path: string; file: File }[]) {
    if (files.length) await load(() => readFolderUpload(files.filter((x) => x.path.endsWith(".json"))), { folder: files.length });
  }

  async function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const entry = e.dataTransfer.items?.[0]?.webkitGetAsEntry?.();
    if (entry?.isDirectory) await pickFolder(await jsonFilesIn(entry as FileSystemDirectoryEntry));
    else await pick(e.dataTransfer.files?.[0]);
  }

  async function load(read: () => Promise<Upload>, facts?: Record<string, unknown>) {
    setError(null);
    setReading(true);
    try {
      const upload = await read();
      if (upload.kind === "instagram") {
        igZip.current = upload.zip;
        igOwner.current = upload.owner;
        setThreads(upload.threads);
        setRawChat(null);
      } else {
        setThreads(null);
        adopt(upload.file, upload.chat);
      }
    } catch (e) {
      setError(e instanceof ExportError ? t.errors[e.code] : t.errors.unreadable);
      logIssue("start.file", e instanceof ExportError ? e.code : "unreadable", { message: e instanceof ExportError ? undefined : String(e), extra: facts });
      setRawChat(null);
    }
    setReading(false);
  }

  function adopt(f: File, parsed: ParsedChat) {
    setFile(f);
    setRawChat(parsed);
    setNames(Object.fromEntries(Object.entries(parsed.participants).map(([alias, display]) => [alias, suggestedName(alias, display)])));
    setMe(null);
    ownerRaw.current = null;
  }

  /** Only the chosen Instagram conversation is uploaded, as a small JSON bundle */
  async function pickThread(thread: InstagramThread) {
    if (!igZip.current) return;
    setError(null);
    setReading(true);
    try {
      const json = JSON.stringify(await instagramBundle(igZip.current, thread));
      const f = new File([json], `instagram-${thread.folders[0].split("/").pop()}.json`, { type: "application/json" });
      const parsed = await loadExport(new TextEncoder().encode(json));
      adopt(f, parsed);
      ownerRaw.current = ownerAlias(parsed, igOwner.current);
      setThreads(null);
    } catch (e) {
      setError(e instanceof ExportError ? t.errors[e.code] : t.errors.unreadable);
      logIssue("start.instagramThread", e instanceof ExportError ? e.code : "unreadable", { message: e instanceof ExportError ? undefined : String(e), extra: { messages: thread.messages } });
    }
    setReading(false);
  }

  if (draft) return <Story draft={draft} />;

  const canContinue = [!!kind, !!stats, true, true, !!me && !!stats?.participants.some((p) => p.alias === me), true, true, EMAIL.test(email.trim())][step];
  const next = () => {
    // Names may have changed: forget a "me" that no longer exists, and pre-select the Instagram account holder
    if (step === 3 && !(me && stats?.participants.some((p) => p.alias === me))) {
      setMe(ownerRaw.current && rawChat ? (renameParticipants(rawChat, names).aliasMap[ownerRaw.current] ?? null) : null);
    }
    if (step === STEPS - 2 && !email) {
      // Prefill the email step from a previous visit
      try {
        setEmail(localStorage.getItem("rk_email") ?? "");
      } catch {}
    }
    if (step < STEPS - 1) setStep(step + 1);
    else {
      try {
        localStorage.setItem("rk_email", email.trim());
      } catch {}
      setDraft({ file: file!, chat: chat!, stats: stats!, kind: kind!, me, lang, note: note.trim(), email: email.trim(), names });
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowHeader step={step} total={STEPS} view={`${step}${threads ? "-pick" : ""}`} onBack={() => (step ? setStep(step - 1) : history.back())} />

      <main key={step} className="mx-auto w-full max-w-xl flex-1 md:flex-none px-5 pb-36 md:pb-2 pt-7">
        {step === 0 && (
          <>
            <RayanSays hint={w.kindHint}>{w.kindTitle}</RayanSays>
            <FlowAnswers className="mt-7 grid grid-cols-2 gap-3">
              {KINDS.map((k, i) => {
                const on = kind === k.id;
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => setKind(k.id)}
                    className={`kind-tile relative flex min-h-[150px] flex-col items-start rounded-[26px] p-4 text-left transition duration-300 ease-[cubic-bezier(.2,.9,.3,1.2)] ${
                      on ? "scale-[1.03] shadow-[0_18px_34px_-16px_rgba(0,0,0,0.45)] ring-[3px] ring-ink" : "hover:-translate-y-1"
                    }`}
                    style={{ background: k.bg, color: k.fg, animationDelay: `${560 + i * 60}ms` }}
                  >
                    <span className="text-[2.6rem] leading-none drop-shadow-[0_6px_8px_rgba(0,0,0,0.12)]" style={{ transform: `rotate(${k.tilt}deg)` }}>
                      {k.emoji}
                    </span>
                    <span className="mt-auto pt-4 text-[17px] font-bold leading-tight">{w.kinds[k.id].title}</span>
                    <span className="mt-1 text-[13px] leading-snug opacity-75">{w.kinds[k.id].hint}</span>
                    {on && <span className="pop absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-sm text-white">✓</span>}
                  </button>
                );
              })}
            </FlowAnswers>
          </>
        )}

        {step === 1 && (
          <>
            <RayanSays hint={threads ? undefined : w.importHint}>{threads ? w.pickThread : w.importTitle}</RayanSays>
            <FlowAnswers>
              {threads ? (
                <ThreadPicker threads={threads} onPick={pickThread} onOther={() => input.current?.click()} busy={reading} />
              ) : (
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={`${dragging ? "scale-[1.02] border-accent" : ""} mt-6 flex aspect-square max-h-[400px] w-full flex-col items-center justify-center rounded-[30px] border-2 p-6 transition ${
                    stats ? "border-accent/40 bg-[#fff3ec]" : "border-dashed border-ink/15 bg-[radial-gradient(circle_at_50%_40%,#fff3ec,#f7f5f3_70%)]"
                  }`}
                >
                  {reading ? (
                    <ReadingFile label={w.readingPrivately} />
                  ) : stats ? (
                    <>
                      <span className="pop mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl text-white shadow-[0_12px_26px_-10px_rgba(255,90,31,0.8)]">
                        ✓
                      </span>
                      <CountUp value={stats.totalMessages} className="text-6xl font-extrabold tracking-tight sm:text-7xl" />
                      <span className="mt-1 text-xl text-muted">{t.common.messages}</span>
                      <Gauge level={signal(stats.totalMessages)} />
                      <span className="mt-auto pt-4 text-sm text-muted">{w.tapToChange}</span>
                    </>
                  ) : (
                    <>
                      <span className="drop-bob relative flex h-24 w-24 items-center justify-center rounded-[28px] bg-white text-5xl shadow-[0_18px_40px_-18px_rgba(0,0,0,0.4)]">
                        📄
                        <span className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-lg font-bold text-white ring-4 ring-[#fff3ec]">↑</span>
                      </span>
                      <span className="mt-6 text-xl font-semibold">{w.chooseFile}</span>
                      <span className="mt-1 text-muted">{w.fileHint}</span>
                      <span className="mt-8 text-sm text-muted">{w.privacy}</span>
                    </>
                  )}
                </button>
              )}
              {stats && !threads && !reading && (
                <div className="mt-4 flex items-end gap-2.5">
                  <RayanAvatar size={30} />
                  <p className="flow-pop rounded-[20px] rounded-bl-md bg-soft px-4 py-2.5 font-medium">{w.signal[signal(stats.totalMessages)]}</p>
                </div>
              )}
            </FlowAnswers>
            <input ref={input} type="file" accept=".txt,.zip,text/plain,application/zip" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            <input
              ref={folderInput}
              type="file"
              className="sr-only"
              {...{ webkitdirectory: "" }}
              onChange={(e) => pickFolder([...(e.target.files ?? [])].map((file) => ({ path: file.webkitRelativePath || file.name, file })))}
            />
            {!threads && !stats && !reading && (
              <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm">
                <span className="flex items-center gap-1.5 rounded-full bg-soft px-3 py-1.5">
                  <WhatsAppIcon className="h-4 w-4" />
                  <span>
                    <Rich text={w.exportTiming.whatsappShort} />
                  </span>
                </span>
                <span className="flex items-center gap-1.5 rounded-full bg-soft px-3 py-1.5">
                  <InstagramIcon className="h-4 w-4" />
                  <span>
                    <Rich text={w.exportTiming.instagramShort} />
                  </span>
                </span>
              </div>
            )}
            {!threads && !stats && (
              <button type="button" onClick={() => folderInput.current?.click()} className="mt-3 hidden w-full text-center text-sm text-muted underline sm:block">
                {w.pickFolder}
              </button>
            )}
            {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
            {!stats && (
              <details className="group mt-4 overflow-hidden rounded-[22px] border border-line bg-white">
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#fff3ec] text-base">💡</span>
                  <span className="flex-1">{w.howToExport}</span>
                  <span className="text-muted transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <div className="px-4 pb-4">
                  <div className="grid grid-cols-2 rounded-full bg-soft p-1 text-sm font-semibold">
                    {(["whatsapp", "instagram"] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGuide(g)}
                        className={`flex items-center justify-center gap-2 rounded-full py-2 transition ${guide === g ? "bg-white shadow-sm" : "text-muted"}`}
                      >
                        {g === "whatsapp" ? <WhatsAppIcon className="h-5 w-5" /> : <InstagramIcon className="h-5 w-5" />}
                        {w.exportTabs[g]}
                      </button>
                    ))}
                  </div>
                  <p className={`mt-4 rounded-2xl px-4 py-3 text-[15px] leading-snug ${guide === "whatsapp" ? "bg-[#e7f8ee] text-[#0f5132]" : "bg-[#fdf0f6] text-[#7a1745]"}`}>
                    <Rich text={w.exportTiming[guide]} />
                  </p>
                  <ol className="mt-4 flex flex-col gap-3">
                    {(guide === "whatsapp" ? w.exportSteps : w.instagramSteps).map((stepText, i) => (
                      <li key={stepText} className="flex gap-3 text-muted">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-bold text-white">{i + 1}</span>
                        <span>
                          <Rich text={stepText} />
                        </span>
                      </li>
                    ))}
                  </ol>
                  {guide === "instagram" && (
                    <a
                      href={w.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 block rounded-2xl bg-gradient-to-r from-[#f9a03f] via-[#e1306c] to-[#833ab4] px-5 py-3.5 text-center font-semibold text-white"
                    >
                      {w.openInstagram}
                    </a>
                  )}
                  {guide === "instagram" && <ComeBack />}
                </div>
              </details>
            )}
            {!threads && !stats && <InAppTip inApp={inApp} />}
          </>
        )}

        {step === 2 && stats && (
          <>
            <RayanSays>{w.whoTalksTitle}</RayanSays>
            <FlowAnswers className="mt-7 rounded-[28px] border border-line bg-white p-5 shadow-[0_24px_50px_-34px_rgba(0,0,0,0.4)]">
              <div className="flex h-14 overflow-hidden rounded-2xl bg-soft">
                {stats.participants.slice(0, 8).map((p, i) => (
                  <div
                    key={p.alias}
                    className="talk-seg flex items-center justify-center overflow-hidden text-[13px] font-bold text-white"
                    style={{ width: `${p.share * 100}%`, background: colorFor(p.alias, order), animationDelay: `${600 + i * 140}ms` }}
                  >
                    {p.share > 0.12 && `${Math.round(p.share * 100)} %`}
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-col gap-3.5">
                {stats.participants.slice(0, 8).map((p, i) => (
                  <div key={p.alias} className="rise flex items-center gap-3" style={{ animationDelay: `${700 + i * 120}ms` }}>
                    <Avatar name={p.alias} color={colorFor(p.alias, order)} size={38} />
                    <span className="min-w-0 flex-1 truncate text-lg font-medium">{p.alias}</span>
                    <span className="text-right">
                      <CountUp value={p.messages} delayMs={700 + i * 120} className="block text-lg font-bold leading-tight" />
                      <span className="text-[13px] text-muted">{Math.round(p.share * 100)} %</span>
                    </span>
                  </div>
                ))}
              </div>
            </FlowAnswers>
          </>
        )}

        {step === 3 && rawStats && rawChat && (
          <>
            <RayanSays hint={w.namesHint}>{w.namesTitle}</RayanSays>
            <FlowAnswers className="mt-7 flex flex-col gap-2.5">
              {rawStats.participants.slice(0, 15).map((p) => (
                <label
                  key={p.alias}
                  className="flex items-center gap-4 rounded-[22px] bg-soft p-3 ring-accent transition focus-within:bg-white focus-within:ring-2"
                >
                  <Avatar name={names[p.alias] || p.alias} color={colorFor(p.alias, rawStats.participants.map((x) => x.alias))} size={46} />
                  <span className="min-w-0 flex-1">
                    {rawChat.participants[p.alias] !== names[p.alias] && (
                      <span className="block truncate text-xs text-muted line-through">{rawChat.participants[p.alias]}</span>
                    )}
                    <input
                      value={names[p.alias] ?? ""}
                      onChange={(e) => setNames((n) => ({ ...n, [p.alias]: e.target.value }))}
                      placeholder={p.alias}
                      maxLength={30}
                      enterKeyHint="done"
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      className="w-full bg-transparent text-lg font-medium outline-none"
                    />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm">✏️</span>
                </label>
              ))}
            </FlowAnswers>
          </>
        )}

        {step === 4 && stats && chat && (
          <>
            <RayanSays>{w.whoAreYouTitle}</RayanSays>
            <FlowAnswers className="mt-8 flex flex-wrap justify-center gap-x-3 gap-y-6">
              {stats.participants.slice(0, 12).map((p) => {
                const on = me === p.alias;
                return (
                  <button key={p.alias} type="button" onClick={() => setMe(p.alias)} className="group flex w-[30%] flex-col items-center gap-2">
                    <span
                      className={`relative rounded-full p-[3px] transition duration-300 ease-[cubic-bezier(.2,.9,.3,1.3)] ${
                        on ? "scale-110 bg-accent" : "bg-transparent group-hover:scale-105"
                      }`}
                    >
                      <span className="block rounded-full bg-white p-[3px]">
                        <Avatar name={p.alias} color={colorFor(p.alias, order)} size={64} />
                      </span>
                      {on && <span className="pop absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink text-sm text-white ring-2 ring-white">✓</span>}
                    </span>
                    <span className={`max-w-full truncate text-[15px] ${on ? "font-bold" : "font-medium"}`}>{chat.participants[p.alias] ?? p.alias}</span>
                  </button>
                );
              })}
            </FlowAnswers>
          </>
        )}

        {step === 5 && (
          <>
            <RayanSays hint={w.langHint}>{w.langTitle}</RayanSays>
            <FlowAnswers className="mt-7 grid grid-cols-2 gap-3">
              {langs.map((l) => {
                const on = lang === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setLang(l.id)}
                    className={`flex items-center gap-3 rounded-[22px] border-2 px-4 py-3.5 text-left text-lg transition ${
                      on ? "border-ink bg-ink text-white" : "border-transparent bg-soft hover:border-ink/15"
                    }`}
                  >
                    <span className="text-[1.7rem] leading-none">{l.flag}</span>
                    <span className="font-semibold">{l.label}</span>
                  </button>
                );
              })}
            </FlowAnswers>
          </>
        )}

        {step === 6 && (
          <>
            <RayanSays hint={w.noteHint}>{w.noteTitle}</RayanSays>
            <FlowAnswers className="mt-7 flex justify-end">
              <div className="w-[92%] rounded-[24px] rounded-br-md bg-bubble-me/60 p-1.5 ring-accent transition focus-within:ring-2">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={5}
                  placeholder={w.notePlaceholder}
                  className="w-full resize-none rounded-[20px] bg-white/80 p-4 text-lg outline-none placeholder:text-muted/70"
                />
                <p className="px-3 pb-1 pt-1 text-right text-xs tabular-nums text-muted">{note.length} / 500</p>
              </div>
            </FlowAnswers>
          </>
        )}

        {step === 7 && (
          <>
            <RayanSays hint={w.emailHint}>{w.emailTitle}</RayanSays>
            <FlowAnswers>
              <label className="mt-7 flex items-center gap-3 rounded-[24px] border-2 border-transparent bg-soft px-3 py-3 transition focus-within:border-ink focus-within:bg-white">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-xl text-white">✉️</span>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  enterKeyHint="go"
                  onKeyDown={(e) => e.key === "Enter" && canContinue && next()}
                  placeholder={w.emailPlaceholder}
                  className="w-full bg-transparent text-lg outline-none"
                />
                {EMAIL.test(email.trim()) && <span className="pop mr-1 text-xl text-[#25d366]">✓</span>}
              </label>
            </FlowAnswers>
          </>
        )}
      </main>

      <FlowButton label={step === STEPS - 1 ? w.create : t.common.continue} disabled={!canContinue} onClick={next} accent={step === STEPS - 1} />
      <style>{`
        .kind-tile { animation: kind-in .55s cubic-bezier(.2,1.3,.4,1) both }
        @keyframes kind-in { from { opacity: 0; transform: translateY(16px) scale(.92) } }
        .talk-seg { transform-origin: left; animation: talk-seg .8s cubic-bezier(.2,.9,.3,1) both }
        @keyframes talk-seg { from { transform: scaleX(0) } }
        @media (prefers-reduced-motion: reduce) { .kind-tile, .talk-seg { animation: none } }
      `}</style>
    </div>
  );
}

/** While a (possibly huge) export is being opened: a file sliding through a scanner */
function ReadingFile({ label }: { label: string }) {
  return (
    <span className="flex flex-col items-center">
      <span className="relative flex h-32 w-32 items-center justify-center">
        <span aria-hidden className="reading-orbit absolute inset-0 rounded-full border-2 border-dashed border-accent/50" />
        <span aria-hidden className="reading-orbit absolute inset-0">
          <span className="absolute -top-3 left-1/2 -ml-4 flex h-8 w-8 items-center justify-center rounded-lg bg-white text-lg shadow-[0_6px_14px_-6px_rgba(0,0,0,0.4)] [animation:reading-orbit_2.4s_linear_infinite_reverse]">📄</span>
        </span>
        <span className="reading-pulse relative overflow-hidden rounded-full ring-4 ring-white shadow-[0_18px_40px_-14px_rgba(255,90,31,0.7)]">
          <RayanAvatar size={84} />
        </span>
      </span>
      <span className="mt-6 text-lg font-medium">
        {label}
        <span className="reading-dots" aria-hidden />
      </span>
      <style>{`
        .reading-orbit { animation: reading-orbit 2.4s linear infinite }
        @keyframes reading-orbit { to { transform: rotate(360deg) } }
        .reading-pulse { animation: reading-pulse 1.2s ease-in-out infinite }
        @keyframes reading-pulse { 50% { transform: scale(1.06) } }
        .reading-dots::after { content: ""; animation: reading-dots 1.2s steps(4) infinite }
        @keyframes reading-dots { 0% { content: "" } 25% { content: "." } 50% { content: ".." } 75% { content: "..." } }
        @media (prefers-reduced-motion: reduce) { .reading-orbit, .reading-pulse, .reading-dots::after { animation: none } }
      `}</style>
    </span>
  );
}

/** Every .json file under a dropped folder, with its path inside the folder */
async function jsonFilesIn(dir: FileSystemDirectoryEntry): Promise<{ path: string; file: File }[]> {
  const out: { path: string; file: File }[] = [];
  const walk = async (d: FileSystemDirectoryEntry) => {
    const reader = d.createReader();
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch.length) break;
      for (const entry of batch) {
        if (entry.isDirectory) await walk(entry as FileSystemDirectoryEntry);
        else if (entry.name.endsWith(".json")) {
          const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
          out.push({ path: entry.fullPath, file });
        }
      }
    }
  };
  await walk(dir);
  return out;
}

function ThreadPicker({
  threads,
  onPick,
  onOther,
  busy,
}: {
  threads: InstagramThread[];
  onPick: (t: InstagramThread) => void;
  onOther: () => void;
  busy: boolean;
}) {
  const { t, intl, num } = useI18n();
  const w = t.wizard;
  const [query, setQuery] = useState("");
  const COLORS = ["#e1306c", "#833ab4", "#f9a03f", "#20b8a6", "#3b82f6", "#8b5cf6"];
  const q = query.trim().toLocaleLowerCase(intl);
  const shown = threads.filter((th) => !q || [th.title, ...th.participants].some((n) => n.toLocaleLowerCase(intl).includes(q)));
  const ready = shown.filter((th) => th.messages >= MIN_MESSAGES);
  const short = shown.filter((th) => th.messages < MIN_MESSAGES);
  // "Instagram User" (deleted accounts) or namesakes: their last message tells them apart
  const sameTitle = new Map<string, number>();
  for (const th of threads) sameTitle.set(th.title, (sameTitle.get(th.title) ?? 0) + 1);
  const month = (ts: number) => new Date(ts).toLocaleDateString(intl, { month: "short", year: "numeric" });
  const period = (th: InstagramThread) =>
    month(th.firstTs) === month(th.lastTs)
      ? new Date(th.lastTs).toLocaleDateString(intl, { day: "numeric", month: "short", year: "numeric" })
      : `${month(th.firstTs)} – ${month(th.lastTs)}`;

  const row = (th: InstagramThread, i: number, tooShort: boolean) => (
    <button
      key={th.id}
      type="button"
      disabled={tooShort}
      onClick={() => onPick(th)}
      className={`flex items-center gap-3 rounded-2xl border border-line p-3 text-left transition ${tooShort ? "opacity-50" : "rise hover:border-ink/40"}`}
      style={tooShort ? undefined : { animationDelay: `${Math.min(i, 10) * 40}ms` }}
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-semibold text-white"
        style={{ background: th.unknown || tooShort ? "#9a9a9a" : COLORS[i % COLORS.length] }}
      >
        {th.unknown ? "?" : th.title.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg">{th.title}</span>
        {(th.unknown || th.request) && (
          <span className="block truncate text-xs font-medium text-muted">{th.unknown ? (th.guessedName ? w.guessedName : w.unknownAccount) : w.messageRequest}</span>
        )}
        <span className="block truncate text-sm text-muted">{w.threadMeta(th.messages, num(th.messages), period(th))}</span>
        {th.snippet && (th.unknown || (sameTitle.get(th.title) ?? 0) > 1) && (
          <span className="block truncate text-sm italic text-muted">“{th.snippet.text}”</span>
        )}
      </span>
      {!tooShort && <span className="text-muted">›</span>}
    </button>
  );

  return (
    <div className="mt-6">
      {threads.length > 8 && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={w.searchThreads}
          className="mt-3 w-full rounded-2xl border border-line bg-soft px-4 py-3 outline-none focus:border-ink"
        />
      )}
      {ready.some((th) => th.unknown) && <p className="mt-3 text-sm text-muted">{w.unknownHint}</p>}
      <div className={`mt-4 flex max-h-[460px] flex-col gap-2 overflow-y-auto pr-1 ${busy ? "pointer-events-none opacity-60" : ""}`}>
        {ready.map((th, i) => row(th, i, false))}
        {short.length > 0 && (
          <details open={!ready.length} className="rounded-2xl p-1">
            <summary className="cursor-pointer py-2 text-sm text-muted">{w.shortThreads(num(short.length))}</summary>
            <div className="mt-1 flex flex-col gap-2">{short.map((th, i) => row(th, i, true))}</div>
          </details>
        )}
      </div>
      <button type="button" onClick={onOther} className="mt-3 text-sm text-muted underline">
        {w.otherFile}
      </button>
    </div>
  );
}

function signal(total: number): "excellent" | "good" | "short" {
  if (total >= 2000) return "excellent";
  if (total >= 300) return "good";
  return "short";
}

/** Three bars, like a signal meter, filled according to how much there is to read */
function Gauge({ level }: { level: "excellent" | "good" | "short" }) {
  const filled = { short: 1, good: 2, excellent: 3 }[level];
  return (
    <span className="mt-5 flex items-end gap-1.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`w-3 rounded-full ${i < filled ? (level === "short" ? "bg-amber-500" : "bg-accent") : "bg-ink/10"}`}
          style={{ height: 14 + i * 10, animation: i < filled ? `pop .4s cubic-bezier(.2,1.6,.4,1) ${900 + i * 140}ms both` : undefined }}
        />
      ))}
    </span>
  );
}
