"use client";

import { useRouter } from "next/navigation";
import { fileFacts, logIssue } from "@/lib/client-issues";
import { useMemo, useRef, useState } from "react";
import { FlowAnswers, FlowButton, FlowHeader, RayanSays } from "@/app/components/flow";
import { Avatar, colorFor } from "@/app/components/motion";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import type { Archive } from "@/lib/chat/archive";
import { instagramBundle, MIN_MESSAGES, type InstagramThread } from "@/lib/chat/instagram";
import { ExportError, loadExport, readUpload } from "@/lib/chat/load";
import type { ReportLang } from "@/lib/chat/types";
import { guessMe } from "@/lib/portrait/me";
import { MAX_CHATS, MIN_CHATS, RELATIONS, type Relation } from "@/lib/portrait/types";
import { InstagramIcon, WhatsAppIcon } from "../../landing/demo";
import { reportLangs } from "../../start/wizard";

// "Ton portrait" upload flow: 2 to 5 conversations (WhatsApp files, threads ticked in one Instagram
// export, or a conversation already bought), who each one is to them, who they are in each, then
// language, a note and the email. Everything is read in the browser; only the chosen chats are sent.

const EMOJI: Record<Relation, string> = {
  mother: "👩",
  father: "👨",
  partner: "❤️",
  ex: "💔",
  crush: "👀",
  friend: "🤝",
  friends: "🍻",
  family: "🏡",
  sibling: "👫",
  work: "💼",
  other: "✨",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STEPS = 5;

type Item = {
  key: string;
  source: "whatsapp" | "instagram";
  participants: Record<string, string>;
  total: number;
  /** Instagram account holder, helps find "me" */
  owner: string | null;
  file: File | null;
  fromChatId?: string;
  relation: Relation | null;
  label: string;
  /** The visitor typed the label: never replace it with a suggestion */
  edited?: boolean;
};

export type Seed = {
  chatId: string;
  participants: Record<string, string>;
  me: string | null;
  source: "whatsapp" | "instagram";
  total: number;
  relation: Relation;
  label: string;
};

/** The other side's name when there is just one, so the label is often already filled in */
const otherName = (participants: Record<string, string>, owner: string | null) => {
  const others = Object.values(participants).filter((n) => !owner || n !== owner);
  return others.length === 1 ? others[0].replace(/[^\p{L}\p{N}' -]+/gu, "").trim() : "";
};

export function PortraitWizard({ seed }: { seed: Seed | null }) {
  const { locale, t, intl, num, path } = useI18n();
  const f = t.portrait.flow;
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [items, setItems] = useState<Item[]>(() =>
    seed
      ? [{ key: seed.chatId, source: seed.source, participants: seed.participants, total: seed.total, owner: seed.me ? seed.participants[seed.me] : null, file: null, fromChatId: seed.chatId, relation: seed.relation, label: seed.label }]
      : [],
  );
  const [mine, setMine] = useState<Record<string, string>>(() => (seed?.me ? { [seed.chatId]: seed.me } : {}));
  const [meName, setMeName] = useState("");
  const [lang, setLang] = useState<ReportLang>(locale);
  const langs = useMemo(() => reportLangs(intl, locale), [intl, locale]);
  const [note, setNote] = useState("");
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem("rk_email") ?? "";
    } catch {
      return "";
    }
  });
  const [reading, setReading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<{ zip: Archive; owner: string | null; threads: InstagramThread[] } | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const input = useRef<HTMLInputElement>(null);

  const left = MAX_CHATS - items.length;
  const isDuplicate = (participants: Record<string, string>, total: number) =>
    items.some((i) => i.total === total && Object.keys(i.participants).sort().join() === Object.keys(participants).sort().join());

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (left <= 0) return setError(f.full);
    setReading(true);
    try {
      const upload = await readUpload(file);
      if (upload.kind === "instagram") {
        setPicker({ zip: upload.zip, owner: upload.owner, threads: upload.threads.filter((th) => th.messages >= MIN_MESSAGES) });
        setTicked(new Set());
      } else {
        const chat = upload.chat;
        if (isDuplicate(chat.participants, chat.messages.length)) setError(f.duplicate);
        else
          setItems((list) => [
            ...list,
            { key: `${file.name}-${chat.messages.length}`, source: "whatsapp", participants: chat.participants, total: chat.messages.length, owner: null, file, relation: null, label: otherName(chat.participants, null) },
          ]);
      }
    } catch (e) {
      setError(e instanceof ExportError ? t.errors[e.code] : t.errors.unreadable);
      logIssue("portrait.file", e instanceof ExportError ? e.code : "unreadable", { message: e instanceof ExportError ? undefined : String(e), extra: fileFacts(file) });
    }
    setReading(false);
    if (input.current) input.current.value = "";
  }

  /** Only the ticked Instagram conversations become small JSON files; the export stays on the phone */
  async function addThreads() {
    if (!picker) return;
    setReading(true);
    try {
      const added: Item[] = [];
      for (const th of picker.threads.filter((x) => ticked.has(x.id))) {
        const json = JSON.stringify(await instagramBundle(picker.zip, th));
        const chat = await loadExport(new TextEncoder().encode(json));
        if (isDuplicate(chat.participants, chat.messages.length)) continue;
        added.push({
          key: th.id,
          source: "instagram",
          participants: chat.participants,
          total: chat.messages.length,
          owner: picker.owner,
          file: new File([json], `instagram-${th.id}.json`, { type: "application/json" }),
          relation: null,
          label: th.group ? th.title : otherName(chat.participants, picker.owner) || th.title,
        });
      }
      setItems((list) => [...list, ...added].slice(0, MAX_CHATS));
      setPicker(null);
    } catch (e) {
      setError(e instanceof ExportError ? t.errors[e.code] : t.errors.unreadable);
      logIssue("portrait.instagramThreads", e instanceof ExportError ? e.code : "unreadable", { message: e instanceof ExportError ? undefined : String(e), extra: { ticked: ticked.size } });
    }
    setReading(false);
  }

  const update = (key: string, patch: Partial<Item>) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  // With two conversations or more we know who "you" are: a two-person chat's label becomes the other one
  const me = useMemo(
    () =>
      guessMe(
        items.map((i) => i.participants),
        items.map((i) => i.owner),
      ),
    [items],
  );
  const suggested = (it: Item, k: number) => {
    const mine = me.aliases[k];
    const others = Object.entries(it.participants).filter(([a]) => a !== mine);
    return mine && others.length === 1 ? others[0][1].replace(/[^\p{L}\p{N}' -]+/gu, "").trim() : "";
  };
  const labelOf = (it: Item, k: number) => (it.edited ? it.label.trim() : it.label.trim() || suggested(it, k));

  /** Entering "who are you": find the one person present in every conversation */
  function guess() {
    const g = guessMe(
      items.map((i) => i.participants),
      items.map((i) => i.owner),
    );
    setMine((prev) => {
      const next = { ...prev };
      items.forEach((it, k) => {
        if (!next[it.key] && g.aliases[k]) next[it.key] = g.aliases[k]!;
      });
      return next;
    });
    if (!meName && g.name) setMeName(g.name);
  }

  const ready = [
    items.length >= MIN_CHATS && items.every((i, k) => i.relation && labelOf(i, k)),
    items.every((i) => mine[i.key] && i.participants[mine[i.key]]) && meName.trim().length > 0,
    true,
    true,
    EMAIL.test(email.trim()),
  ][step];

  async function submit() {
    setSending(true);
    setError(null);
    try {
      localStorage.setItem("rk_email", email.trim());
    } catch {}
    try {
      // Each file goes straight to storage (several big chats exceed what one request can carry)
      const files = items.filter((i) => i.file);
      const keys = new Map<string, string>();
      if (files.length) {
        const res = await fetch("/api/portraits/uploads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ count: files.length }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(errorText(t, data.error));
        for (const [k, it] of files.entries()) {
          const { key, url } = data.uploads[k] as { key: string; url: string };
          const put = await fetch(url, { method: "PUT", headers: { "Content-Type": it.file!.type || "application/octet-stream" }, body: it.file });
          if (!put.ok) {
            logIssue("portrait.upload", `storage_${put.status}`, { extra: fileFacts(it.file) });
            throw new Error(t.errors.connection);
          }
          keys.set(it.key, key);
        }
      }
      const res = await fetch("/api/portraits", {
        method: "POST",
        body: (() => {
          const form = new FormData();
          form.set(
            "meta",
            JSON.stringify({
              lang,
              note: note.trim(),
              email: email.trim(),
              meName: meName.trim(),
              chats: items.map((i, k) => ({
                relation: i.relation,
                label: labelOf(i, k),
                me: mine[i.key],
                ...(i.fromChatId ? { fromChatId: i.fromChatId } : { upload: keys.get(i.key) }),
              })),
            }),
          );
          return form;
        })(),
      });
      // A proxy error page isn't JSON: say something readable instead of the browser's parse error
      const data = await res.json().catch(() => ({ error: res.status === 413 ? "tooBig" : "generic" }));
      if (!res.ok) throw new Error(errorText(t, data.error));
      router.push(path(`/p/${data.id}`));
    } catch (e) {
      logIssue("portrait.submit", "failed", { message: e instanceof Error ? e.message : String(e), extra: { chats: items.length } });
      setError(e instanceof Error ? e.message : t.errors.connection);
      setSending(false);
    }
  }

  const next = () => {
    if (!ready) {
      if (step === 0) setError(items.length < MIN_CHATS ? f.needMore : f.needRelation);
      return;
    }
    setError(null);
    if (step === 0) guess();
    if (step < STEPS - 1) setStep(step + 1);
    else submit();
  };

  if (sending) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
        <span className="flex gap-1.5" aria-hidden>
          {[0, 1, 2].map((d) => (
            <span key={d} className="flow-dot h-3 w-3 rounded-full bg-accent" style={{ animationDelay: `${d * 140}ms` }} />
          ))}
        </span>
        <p className="mt-5 font-serif text-2xl">{f.creating}</p>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <FlowHeader step={step} total={STEPS} view={`${step}-${!!picker}`} onBack={() => (picker ? setPicker(null) : step ? setStep(step - 1) : history.back())} />
      <main key={`${step}-${!!picker}`} className="mx-auto w-full max-w-xl flex-1 md:flex-none px-5 pb-40 md:pb-2 pt-7">
        {step === 0 && !picker && (
          <>
            <RayanSays hint={f.chatsHint}>{f.chatsTitle}</RayanSays>
            <FlowAnswers className="mt-6 flex flex-col gap-3">
              {items.map((it, k) => {
                const others = Object.entries(it.participants)
                  .filter(([a]) => a !== me.aliases[k])
                  .slice(0, 4);
                return (
                  <div key={it.key} className="rise rounded-[24px] border border-line bg-white p-4" style={{ animationDelay: `${k * 60}ms` }}>
                    <div className="flex items-center gap-3">
                      {it.source === "instagram" ? <InstagramIcon className="h-9 w-9 shrink-0" /> : <WhatsAppIcon className="h-9 w-9 shrink-0" />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{others.map(([, n]) => n).join(", ")}</span>
                        <span className="block text-[13px] text-muted">
                          {f.messages(num(it.total))}
                          {it.fromChatId && <span className="ml-1.5 text-accent">· {f.fromReport}</span>}
                        </span>
                      </span>
                      <button type="button" onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))} className="rounded-full px-2.5 py-1 text-sm text-muted hover:bg-soft" aria-label={f.remove}>
                        ✕
                      </button>
                    </div>
                    <p className="mt-4 text-[13px] font-semibold uppercase tracking-[0.14em] text-muted">{f.whoIs}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {RELATIONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => update(it.key, { relation: r })}
                          className={`rounded-full border px-3 py-1.5 text-[14px] transition ${it.relation === r ? "border-ink bg-ink text-white" : "border-line hover:border-ink/30"}`}
                        >
                          {EMOJI[r]} {f.relations[r]}
                        </button>
                      ))}
                    </div>
                    <input
                      value={it.edited ? it.label : it.label || suggested(it, k)}
                      onChange={(e) => update(it.key, { label: e.target.value, edited: true })}
                      placeholder={f.labelPlaceholder}
                      maxLength={40}
                      enterKeyHint="done"
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      className="mt-3 w-full rounded-2xl bg-soft px-4 py-3 text-[16px] outline-none ring-accent focus:bg-white focus:ring-2"
                    />
                  </div>
                );
              })}

              {left > 0 && (
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  disabled={reading}
                  className="flex items-center gap-4 rounded-[24px] border-2 border-dashed border-ink/15 bg-[radial-gradient(circle_at_20%_50%,#fff3ec,#f7f5f3_70%)] p-4 text-left transition hover:border-accent/50"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-[0_10px_24px_-14px_rgba(0,0,0,0.4)]">{reading ? "⏳" : "＋"}</span>
                  <span className="flex-1">
                    <span className="block font-semibold">{reading ? f.reading : f.add}</span>
                    <span className="block text-[13px] text-muted">{f.addHint}</span>
                  </span>
                  <span className="text-[13px] font-semibold text-accent">{f.left(left)}</span>
                </button>
              )}
              <p className="text-center text-[13px] text-muted tabular-nums">{f.count(items.length, MAX_CHATS)}</p>
            </FlowAnswers>
            <input ref={input} type="file" accept=".txt,.zip,text/plain,application/zip" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          </>
        )}

        {step === 0 && picker && (
          <>
            <RayanSays hint={f.pickHint(left)}>{f.pickThreads}</RayanSays>
            <FlowAnswers className="mt-6 flex flex-col gap-2">
              {picker.threads.map((th) => {
                const on = ticked.has(th.id);
                const full = !on && ticked.size >= left;
                return (
                  <button
                    key={th.id}
                    type="button"
                    disabled={full}
                    onClick={() => {
                      const n = new Set(ticked);
                      if (on) n.delete(th.id);
                      else n.add(th.id);
                      setTicked(n);
                    }}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${on ? "border-ink bg-white" : "border-transparent bg-soft"} ${full ? "opacity-40" : ""}`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] ${on ? "bg-accent text-white" : "border-2 border-line bg-white"}`}>{on ? "✓" : ""}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{th.title}</span>
                      <span className="block text-[13px] text-muted">{f.messages(num(th.messages))}</span>
                    </span>
                  </button>
                );
              })}
            </FlowAnswers>
          </>
        )}

        {step === 1 && (
          <>
            <RayanSays hint={f.meHint}>{f.meTitle}</RayanSays>
            <FlowAnswers className="mt-6 flex flex-col gap-3">
              <label className="flex items-center gap-3 rounded-[22px] bg-soft p-3 ring-accent focus-within:bg-white focus-within:ring-2">
                <span className="text-sm font-semibold text-muted">{f.meName}</span>
                <input value={meName} onChange={(e) => setMeName(e.target.value)} maxLength={40} enterKeyHint="done" onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} className="w-full bg-transparent text-lg font-semibold outline-none" />
              </label>
              {items.map((it, k) => {
                const order = Object.keys(it.participants);
                return (
                  <div key={it.key} className="rounded-[22px] border border-line bg-white p-4">
                    <p className="flex items-center gap-2 font-semibold">
                      <span>{it.relation ? EMOJI[it.relation] : "💬"}</span>
                      {labelOf(it, k)}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {order.slice(0, 12).map((alias) => {
                        const on = mine[it.key] === alias;
                        return (
                          <button
                            key={alias}
                            type="button"
                            onClick={() => setMine((m) => ({ ...m, [it.key]: alias }))}
                            className={`flex items-center gap-2 rounded-full border-2 py-1 pl-1 pr-3 transition ${on ? "border-accent bg-[#fff3ec]" : "border-line"}`}
                          >
                            <Avatar name={it.participants[alias]} color={colorFor(alias, order)} size={26} />
                            <span className={on ? "font-semibold" : ""}>{it.participants[alias]}</span>
                            {on && <span className="text-accent">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                    {!mine[it.key] && <p className="mt-2 text-[13px] text-accent">{f.meMissing}</p>}
                  </div>
                );
              })}
            </FlowAnswers>
          </>
        )}

        {step === 2 && (
          <>
            <RayanSays hint={t.wizard.langHint}>{t.wizard.langTitle}</RayanSays>
            <FlowAnswers className="mt-7 grid grid-cols-2 gap-3">
              {langs.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLang(l.id)}
                  className={`flex items-center gap-3 rounded-[22px] border-2 px-4 py-3.5 text-left text-lg transition ${lang === l.id ? "border-ink bg-ink text-white" : "border-transparent bg-soft hover:border-ink/15"}`}
                >
                  <span className="text-[1.7rem] leading-none">{l.flag}</span>
                  <span className="font-semibold">{l.label}</span>
                </button>
              ))}
            </FlowAnswers>
          </>
        )}

        {step === 3 && (
          <>
            <RayanSays hint={t.wizard.noteHint}>{t.wizard.noteTitle}</RayanSays>
            <FlowAnswers className="mt-7 flex justify-end">
              <div className="w-[92%] rounded-[24px] rounded-br-md bg-bubble-me/60 p-1.5 ring-accent transition focus-within:ring-2">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={5}
                  placeholder={t.wizard.notePlaceholder}
                  className="w-full resize-none rounded-[20px] bg-white/80 p-4 text-lg outline-none placeholder:text-muted/70"
                />
              </div>
            </FlowAnswers>
          </>
        )}

        {step === 4 && (
          <>
            <RayanSays hint={t.wizard.emailHint}>{t.wizard.emailTitle}</RayanSays>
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
                  onKeyDown={(e) => e.key === "Enter" && ready && next()}
                  placeholder={t.wizard.emailPlaceholder}
                  className="w-full bg-transparent text-lg outline-none"
                />
                {EMAIL.test(email.trim()) && <span className="pop mr-1 text-xl text-[#25d366]">✓</span>}
              </label>
            </FlowAnswers>
          </>
        )}

        {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
      </main>

      {picker ? (
        <FlowButton label={f.addSelected(ticked.size)} disabled={!ticked.size || reading} onClick={addThreads} />
      ) : (
        <FlowButton label={step === STEPS - 1 ? f.create : t.common.continue} disabled={!ready && step !== 0} onClick={next} accent={step === STEPS - 1} />
      )}
    </div>
  );
}
