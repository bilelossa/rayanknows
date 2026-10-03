"use client";

import { useMemo, useRef, useState } from "react";
import { Avatar, colorFor, CountUp } from "@/app/components/motion";
import { RayanAvatar } from "@/app/components/rayan";
import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import { Rich } from "@/i18n/rich";
import type { Archive } from "@/lib/chat/archive";
import { instagramBundle, MIN_MESSAGES, ownerAlias, type InstagramThread } from "@/lib/chat/instagram";
import { ExportError, loadExport, readFolderUpload, readUpload, type Upload } from "@/lib/chat/load";
import { computeStats, type ChatStats } from "@/lib/chat/stats";
import { renameParticipants, suggestedName } from "@/lib/chat/rename";
import { OFFERED_REPORT_LANGS, type ChatKind, type ParsedChat, type ReportLang } from "@/lib/chat/types";
import { Story } from "./story";

const KINDS: { id: ChatKind; emoji: string }[] = [
  { id: "couple", emoji: "💌" },
  { id: "group", emoji: "😂" },
  { id: "friend", emoji: "🫶" },
  { id: "family", emoji: "🏠" },
  { id: "work", emoji: "📋" },
  { id: "other", emoji: "🤷" },
];

const REPORT_FLAGS: Record<ReportLang, string> = { fr: "🇫🇷", en: "🇬🇧", es: "🇪🇸", pt: "🇧🇷", it: "🇮🇹", de: "🇩🇪", ar: "🇲🇦" };

/** Report languages, named in the site language ("Englisch", "Inglés"…), the site's own first */
function reportLangs(intl: string, current: ReportLang) {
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

  // Everything after the rename step sees the cleaned names
  const chat = useMemo(() => (rawChat ? renameParticipants(rawChat, names).chat : null), [rawChat, names]);
  const stats = useMemo<ChatStats | null>(() => (chat ? computeStats(chat) : null), [chat]);
  const rawStats = useMemo<ChatStats | null>(() => (rawChat ? computeStats(rawChat) : null), [rawChat]);
  const order = useMemo(() => stats?.participants.map((p) => p.alias) ?? [], [stats]);

  async function pick(f: File | undefined) {
    if (f) await load(() => readUpload(f));
  }

  /** Unzipped Instagram export (Safari on Mac unzips downloads): only its .json files matter */
  async function pickFolder(files: { path: string; file: File }[]) {
    if (files.length) await load(() => readFolderUpload(files.filter((x) => x.path.endsWith(".json"))));
  }

  async function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const entry = e.dataTransfer.items?.[0]?.webkitGetAsEntry?.();
    if (entry?.isDirectory) await pickFolder(await jsonFilesIn(entry as FileSystemDirectoryEntry));
    else await pick(e.dataTransfer.files?.[0]);
  }

  async function load(read: () => Promise<Upload>) {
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
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-line bg-paper px-4 py-4">
        <button
          type="button"
          aria-label={t.common.back}
          onClick={() => (step ? setStep(step - 1) : history.back())}
          className="text-2xl leading-none text-muted"
        >
          ←
        </button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft">
          <div className="h-full rounded-full bg-ink transition-all duration-500" style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
        </div>
        <span className="text-sm text-muted tabular-nums">
          {t.common.stepOf(step + 1, STEPS)}
        </span>
      </header>

      <main key={step} className="rise mx-auto w-full max-w-xl flex-1 px-5 pb-32 pt-8">
        {step === 0 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.kindTitle}</h1>
            <div className="mt-7 flex flex-col gap-3">
              {KINDS.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKind(k.id)}
                  className={`flex items-center gap-4 rounded-2xl border p-4 text-left transition ${
                    kind === k.id ? "border-ink bg-soft" : "border-line hover:border-ink/40"
                  }`}
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-soft text-2xl">{k.emoji}</span>
                  <span>
                    <span className="block text-lg font-medium">{w.kinds[k.id].title}</span>
                    <span className="block text-muted">{w.kinds[k.id].hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.importTitle}</h1>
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
              className={`${dragging ? "scale-[1.02] border-ink" : ""} mt-7 flex aspect-square max-h-[420px] w-full flex-col items-center justify-center rounded-3xl border-2 p-6 transition ${
                stats ? "border-accent/40 bg-[#fff3ec]" : "drop-idle border-dashed border-ink/15 bg-[radial-gradient(circle_at_50%_40%,#fff3ec,#f7f5f3_70%)]"
              }`}
            >
              {reading ? (
                <ReadingFile label={w.readingPrivately} />
              ) : stats ? (
                <>
                  <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl text-white shadow-[0_12px_26px_-10px_rgba(255,90,31,0.8)]">✓</span>
                  <CountUp value={stats.totalMessages} className="text-6xl font-extrabold tracking-tight sm:text-7xl" />
                  <span className="mt-2 text-xl text-muted">{t.common.messages}</span>
                  <span className={`mt-5 font-semibold ${signal(stats.totalMessages, w).color}`}>{signal(stats.totalMessages, w).label}</span>
                  <span className="mt-auto text-sm text-muted">{w.tapToChange}</span>
                </>
              ) : (
                <>
                  <span className="drop-bob relative flex h-24 w-24 items-center justify-center rounded-[28px] bg-white text-5xl shadow-[0_18px_40px_-18px_rgba(0,0,0,0.4)]">
                    📄
                    <span className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-lg font-bold text-white ring-4 ring-[#fff3ec]">↑</span>
                  </span>
                  <span className="mt-6 text-xl font-medium">{w.chooseFile}</span>
                  <span className="mt-1 text-muted">{w.fileHint}</span>
                  <span className="mt-8 text-sm text-muted">{w.privacy}</span>
                </>
              )}
            </button>
            )}
            <input ref={input} type="file" accept=".txt,.zip,text/plain,application/zip" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            <input
              ref={folderInput}
              type="file"
              className="sr-only"
              {...{ webkitdirectory: "" }}
              onChange={(e) => pickFolder([...(e.target.files ?? [])].map((file) => ({ path: file.webkitRelativePath || file.name, file })))}
            />
            {!threads && !stats && (
              <button type="button" onClick={() => folderInput.current?.click()} className="mt-3 hidden w-full text-center text-sm text-muted underline sm:block">
                {w.pickFolder}
              </button>
            )}
            {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
            <details className="mt-4 rounded-2xl border border-line p-4">
              <summary className="cursor-pointer font-medium">{w.howToExport}</summary>
              <div className="mt-3 grid grid-cols-2 rounded-full bg-soft p-1 text-sm font-medium">
                {(["whatsapp", "instagram"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGuide(g)}
                    className={`rounded-full py-2 transition ${guide === g ? "bg-white shadow-sm" : "text-muted"}`}
                  >
                    {w.exportTabs[g]}
                  </button>
                ))}
              </div>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-muted">
                {(guide === "whatsapp" ? w.exportSteps : w.instagramSteps).map((stepText) => (
                  <li key={stepText}>
                    <Rich text={stepText} />
                  </li>
                ))}
              </ol>
              {guide === "instagram" && (
                <a
                  href={w.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 block rounded-2xl bg-gradient-to-r from-[#f9a03f] via-[#e1306c] to-[#833ab4] px-5 py-3.5 text-center font-medium text-white"
                >
                  {w.openInstagram}
                </a>
              )}
            </details>
          </>
        )}

        {step === 2 && stats && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.whoTalksTitle}</h1>
            <div className="mt-8 flex flex-col gap-6">
              {stats.participants.slice(0, 8).map((p, i) => (
                <div key={p.alias}>
                  <div className="flex items-center gap-2 text-lg">
                    <span className="h-3 w-3 rounded-full" style={{ background: colorFor(p.alias, order) }} />
                    <span className="flex-1 truncate">{p.alias}</span>
                    <span className="text-muted">
                      <CountUp value={p.messages} delayMs={i * 120} /> 💬 {Math.round(p.share * 100)} %
                    </span>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-soft">
                    <div
                      className="h-full rounded-full"
                      style={{
                        background: colorFor(p.alias, order),
                        width: `${(p.messages / stats.participants[0].messages) * 100}%`,
                        animation: `grow 1.2s cubic-bezier(0.2,0.7,0.2,1) ${i * 120}ms both`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <style>{`@keyframes grow{from{width:0}}`}</style>
          </>
        )}

        {step === 3 && rawStats && rawChat && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.namesTitle}</h1>
            <p className="mt-2 text-muted">{w.namesHint}</p>
            <div className="mt-7 flex flex-col gap-3">
              {rawStats.participants.slice(0, 15).map((p) => (
                <label key={p.alias} className="flex items-center gap-4 rounded-2xl border border-line p-3 focus-within:border-ink">
                  <Avatar name={names[p.alias] || p.alias} color={colorFor(p.alias, rawStats.participants.map((x) => x.alias))} size={44} />
                  <span className="flex-1">
                    {rawChat.participants[p.alias] !== names[p.alias] && (
                      <span className="block text-xs text-muted line-through">{rawChat.participants[p.alias]}</span>
                    )}
                    <input
                      value={names[p.alias] ?? ""}
                      onChange={(e) => setNames((n) => ({ ...n, [p.alias]: e.target.value }))}
                      placeholder={p.alias}
                      maxLength={30}
                      className="w-full bg-transparent text-lg outline-none"
                    />
                  </span>
                  <span className="text-sm text-muted">✏️</span>
                </label>
              ))}
            </div>
          </>
        )}

        {step === 4 && stats && chat && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.whoAreYouTitle}</h1>
            <div className="mt-7 flex flex-col gap-3">
              {stats.participants.slice(0, 12).map((p) => (
                <button
                  key={p.alias}
                  type="button"
                  onClick={() => setMe(p.alias)}
                  className={`flex items-center gap-4 rounded-2xl border p-4 text-left text-lg transition ${
                    me === p.alias ? "border-ink bg-soft" : "border-line hover:border-ink/40"
                  }`}
                >
                  <Avatar name={p.alias} color={colorFor(p.alias, order)} />
                  <span className="flex-1">{chat.participants[p.alias] ?? p.alias}</span>
                  {me === p.alias && <span>✓</span>}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.langTitle}</h1>
            <p className="mt-2 text-muted">{w.langHint}</p>
            <div className="mt-7 flex flex-wrap gap-2.5">
              {langs.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLang(l.id)}
                  className={`rounded-full border px-4 py-2.5 text-lg transition ${
                    lang === l.id ? "border-ink bg-ink text-paper" : "border-line hover:border-ink/40"
                  }`}
                >
                  {l.flag} {l.label}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 7 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.emailTitle}</h1>
            <p className="mt-2 text-muted">{w.emailHint}</p>
            <label className="mt-7 flex items-center gap-3 rounded-2xl border border-line bg-soft px-4 py-4 focus-within:border-ink">
              <span className="text-xl">✉️</span>
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={w.emailPlaceholder}
                className="w-full bg-transparent text-lg outline-none"
              />
            </label>
          </>
        )}

        {step === 6 && (
          <>
            <h1 className="text-[1.75rem] font-semibold leading-tight">{w.noteTitle}</h1>
            <p className="mt-2 text-muted">{w.noteHint}</p>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={5}
              placeholder={w.notePlaceholder}
              className="mt-6 w-full rounded-2xl border border-line bg-soft p-4 text-lg outline-none focus:border-ink"
            />
          </>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-paper via-paper to-transparent px-5 pb-6 pt-8">
        <div className="mx-auto max-w-xl">
          <button
            type="button"
            disabled={!canContinue}
            onClick={next}
            className={`w-full rounded-2xl px-6 py-4 text-lg font-medium text-white transition disabled:bg-[#9a9a9a] ${
              step === STEPS - 1 ? "bg-ink shadow-[0_10px_30px_-8px_rgba(255,90,31,0.7)]" : "bg-ink"
            }`}
          >
            {step === STEPS - 1 ? w.create : t.common.continue}
          </button>
        </div>
      </div>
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
      <p className="text-lg font-medium">{w.pickThread}</p>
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

function signal(total: number, w: Messages["wizard"]) {
  if (total >= 2000) return { label: w.signal.excellent, color: "text-green-700" };
  if (total >= 300) return { label: w.signal.good, color: "text-green-700" };
  return { label: w.signal.short, color: "text-amber-700" };
}
