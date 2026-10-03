"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar } from "@/app/components/calendar";
import { RayanClip } from "@/app/components/rayan-clip";
import { ChatThread, colorFor, CountUp, useCountUp, type BubbleItem } from "@/app/components/motion";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { isoDay } from "@/lib/chat/stats";
import type { Message } from "@/lib/chat/types";
import type { Draft } from "./wizard";

const READING_MS = 6500;
const SLIDES = 5;

export function Story({ draft }: { draft: Draft }) {
  const router = useRouter();
  const { t, intl, path } = useI18n();
  const st = t.story;
  const [id, setId] = useState<string | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slide, setSlide] = useState(-1); // -1 = reading animation
  const started = useRef(false);

  // Upload + free preview run in the background while the story plays
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const form = new FormData();
      form.set("file", draft.file);
      form.set("kind", draft.kind);
      form.set("lang", draft.lang);
      if (draft.me) form.set("me", draft.me);
      if (draft.note) form.set("note", draft.note);
      form.set("email", draft.email);
      form.set("names", JSON.stringify(draft.names));
      const res = await fetch("/api/chats", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) return setError(errorText(t, data.error));
      setId(data.id);
      const preview = await fetch(`/api/chats/${data.id}/preview`, { method: "POST" });
      // Daily free-preview limit reached: still let them through to buy the full report
      if (!preview.ok && preview.status !== 429) return setError(errorText(t, (await preview.json()).error, "previewFailed"));
      setPreviewReady(true);
    })().catch(() => setError(t.errors.connection));
  }, [draft, t]);

  useEffect(() => {
    if (slide !== -1) return;
    const t = setTimeout(() => setSlide(0), READING_MS + 600);
    return () => clearTimeout(t);
  }, [slide]);

  const order = useMemo(() => draft.stats.participants.map((p) => p.alias), [draft.stats]);
  const colors = (alias: string) => colorFor(alias, order);
  const label = (alias: string) => (alias === draft.me ? t.common.me : alias);

  if (error) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-5 text-center">
        <p className="text-xl">{error}</p>
        <button type="button" onClick={() => location.reload()} className="mt-6 rounded-2xl bg-ink px-6 py-4 text-white">
          {st.restart}
        </button>
      </main>
    );
  }

  if (slide === -1) return <Reading draft={draft} colors={colors} />;
  const longDate = (ts: number) => new Date(ts).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  const last = slide === SLIDES - 1;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-4 border-b border-line bg-paper px-4 py-4">
        <button type="button" aria-label={t.common.back} onClick={() => setSlide(Math.max(0, slide - 1))} className="text-2xl leading-none text-muted">
          ←
        </button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft">
          <div className="h-full rounded-full bg-ink transition-all duration-500" style={{ width: `${((slide + 1) / SLIDES) * 100}%` }} />
        </div>
        <span className="text-sm text-muted tabular-nums">
          {t.common.stepOf(slide + 1, SLIDES)}
        </span>
      </header>

      <main key={slide} className="rise mx-auto w-full max-w-xl flex-1 px-5 pb-32 pt-8">
        {slide === 0 && (
          <>
            <h1 className="text-[2rem] font-semibold leading-tight">{st.calendarTitle}</h1>
            <p className="mt-2 text-lg text-muted">{st.calendarHint}</p>
            <div className="mt-6">
              <Calendar daily={draft.stats.daily} />
            </div>
          </>
        )}
        {slide === 1 && <Rhythm draft={draft} colors={colors} label={label} longDate={longDate} />}
        {slide === 2 && (
          <>
            <h1 className="text-[2rem] font-semibold leading-tight">{st.startedTitle}</h1>
            <div className="mt-6">
              <ChatThread
                title={longDate(draft.chat.messages[0].ts)}
                items={dayMessages(draft.chat.messages, "first", st.media)}
                me={draft.me}
                names={draft.chat.participants}
                colors={colors}
                animate
              />
            </div>
          </>
        )}
        {slide === 3 && (
          <>
            <h1 className="text-[2rem] font-semibold leading-tight">{st.endsTitle}</h1>
            <div className="mt-6">
              <ChatThread
                title={longDate(draft.chat.messages[draft.chat.messages.length - 1].ts)}
                items={dayMessages(draft.chat.messages, "last", st.media)}
                me={draft.me}
                names={draft.chat.participants}
                colors={colors}
                animate
              />
            </div>
          </>
        )}
        {slide === 4 && <Words draft={draft} colors={colors} label={label} />}
      </main>

      <div className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-paper via-paper to-transparent px-5 pb-6 pt-8">
        <div className="mx-auto max-w-xl">
          <button
            type="button"
            disabled={last && !(id && previewReady)}
            onClick={() => (last ? router.push(path(`/c/${id}`)) : setSlide(slide + 1))}
            className={`w-full rounded-2xl bg-ink px-6 py-4 text-lg font-medium text-white transition disabled:bg-[#9a9a9a] ${
              last ? "shadow-[0_10px_30px_-8px_rgba(255,90,31,0.7)]" : ""
            }`}
          >
            {!last ? t.common.continue : id && previewReady ? st.seeVerdict : st.finishing}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Reading({ draft, colors }: { draft: Pick<Draft, "chat" | "stats" | "me">; colors: (a: string) => string }) {
  const { t, num } = useI18n();
  const total = draft.stats.totalMessages;
  const read = useCountUp(total, READING_MS);
  // Real messages from the chat stream up into Rayan, one every ~0.3 s
  const sample = useMemo(() => {
    const withText = draft.chat.messages.filter((m) => m.text && m.text.length < 90);
    const step = Math.max(1, Math.floor(withText.length / 40));
    return withText.filter((_, i) => i % step === 0).slice(0, 40);
  }, [draft.chat.messages]);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 320);
    return () => clearInterval(id);
  }, []);
  const flying = sample.length ? [0, 1, 2, 3, 4, 5].map((k) => tick - k).filter((n) => n >= 0) : [];
  const progress = total ? read / total : 0;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col items-center overflow-hidden px-5 pt-10">
      <div className="relative h-[250px] w-[250px]">
        <div aria-hidden className="absolute inset-[-40px] rounded-full bg-[radial-gradient(circle,rgba(255,90,31,0.25),transparent_68%)]" />
        <svg viewBox="0 0 250 250" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="125" cy="125" r="116" fill="none" stroke="#f3ece6" strokeWidth="9" />
          <circle cx="125" cy="125" r="116" fill="none" stroke="#ff5a1f" strokeWidth="9" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - progress} />
        </svg>
        <div className="absolute inset-[18px] overflow-hidden rounded-full bg-[#fff1e8]">
          <RayanClip clip="surprise" loop className="absolute left-1/2 top-[-96px] h-[532px] w-[300px] -translate-x-1/2" />
        </div>
        <span className="reading-badge absolute -right-1 top-6 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-xl text-white shadow-lg">🔍</span>
      </div>

      <p className="mt-6 text-lg text-muted">{t.story.reading}</p>
      <p className="text-6xl font-extrabold tabular-nums tracking-tight sm:text-7xl">{num(read)}</p>
      <p className="mt-1 text-lg text-muted">{t.story.ofMessages(num(total))}</p>

      {/* The stream: bubbles rise from the bottom and get pulled into Rayan */}
      <div className="relative mt-6 h-[260px] w-full">
        {flying.map((n) => {
          const m = sample[n % sample.length];
          const mine = m.sender === draft.me;
          const lane = (n * 37) % 3;
          return (
            <div
              key={n}
              className="reading-fly absolute bottom-0 max-w-[70%]"
              style={{ left: mine ? undefined : `${4 + lane * 8}%`, right: mine ? `${4 + lane * 8}%` : undefined, ["--dx" as string]: mine ? "-30%" : "30%" }}
            >
              <div className={`rounded-2xl px-3.5 py-2 text-[15px] leading-snug shadow-[0_6px_18px_-10px_rgba(0,0,0,0.35)] ${mine ? "rounded-tr-md bg-bubble-me" : "rounded-tl-md bg-white ring-1 ring-line"}`}>
                {!mine && m.sender && (
                  <p className="text-[12px] font-semibold" style={{ color: colors(m.sender) }}>
                    {draft.chat.participants[m.sender] ?? m.sender}
                  </p>
                )}
                <p className="truncate">{m.text}</p>
              </div>
            </div>
          );
        })}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-paper to-transparent" />
      </div>
      <style>{`
        .reading-fly { animation: reading-fly 1.9s cubic-bezier(.4,0,.6,1) both }
        @keyframes reading-fly {
          0% { opacity: 0; transform: translateY(30px) scale(.9) }
          15% { opacity: 1; transform: none }
          100% { opacity: 0; transform: translate(var(--dx), -250px) scale(.35) }
        }
        .reading-badge { animation: reading-badge 1.6s ease-in-out infinite }
        @keyframes reading-badge { 50% { transform: rotate(-14deg) translateY(-4px) } }
        @media (prefers-reduced-motion: reduce) { .reading-fly, .reading-badge { animation: none } }
      `}</style>
    </main>
  );
}

function Rhythm({
  draft,
  colors,
  label,
  longDate,
}: {
  draft: Draft;
  colors: (a: string) => string;
  label: (a: string) => string;
  longDate: (ts: number) => string;
}) {
  const { t } = useI18n();
  const st = t.story;
  const s = draft.stats;
  const people = s.participants.slice(0, 4);
  const maxHour = Math.max(...s.hours);
  const late = Math.round(((s.hours[22] + s.hours[23] + s.hours[0] + s.hours[1] + s.hours[2]) / s.totalMessages) * 100);
  const peak = s.hours.indexOf(maxHour);
  return (
    <>
      <h1 className="text-[2rem] font-semibold leading-tight">{st.rhythmTitle}</h1>
      <div className="mt-6 flex flex-col gap-3">
        <div className="rounded-3xl bg-[#dccbff] p-6 text-[#3b1f7a]">
          <p className="text-xl font-semibold">{st.medianReply}</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {people.map((p) => (
              <div key={p.alias}>
                <p className="font-semibold" style={{ color: colors(p.alias) }}>
                  {label(p.alias)}
                </p>
                <p className="mt-1">
                  <CountUp value={Math.max(1, Math.round(p.medianReplyMinutes ?? 0))} className="text-5xl font-bold" />{" "}
                  <span className="text-lg">{st.minutes}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
        {s.busiestDay && (
          <div className="rounded-3xl bg-[#ffd3b5] p-6 text-[#6b2c00]">
            <p className="text-xl font-semibold">{st.recordDay}</p>
            <p className="mt-3">
              <CountUp value={s.busiestDay.messages} className="text-5xl font-bold" />{" "}
              <span>{st.messagesOn(longDate(Date.parse(s.busiestDay.date)))}</span>
            </p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl bg-[#bff0de] p-6 text-[#0f3d32]">
            <p className="text-xl font-semibold">{st.streak}</p>
            <p className="mt-3">
              <CountUp value={s.longestStreakDays} className="text-5xl font-bold" /> <span>{st.days}</span>
            </p>
          </div>
          <div className="rounded-3xl bg-[#ffd0dc] p-6 text-[#7a0f33]">
            <p className="text-xl font-semibold">{st.longestSilence}</p>
            {s.longestSilence ? (
              <p className="mt-3">
                <CountUp value={Math.round(s.longestSilence.days)} className="text-5xl font-bold" /> <span>{st.days}</span>
              </p>
            ) : (
              <p className="mt-3 text-lg">{st.neverSilent}</p>
            )}
          </div>
        </div>
        <div className="rounded-3xl bg-[#fde8a8] p-6 text-[#4a3a00]">
          <p className="text-xl font-semibold">{st.byHour}</p>
          <div className="mt-4 flex h-28 items-end gap-[3px]">
            {s.hours.map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-md"
                style={{
                  height: `${Math.max(3, (h / maxHour) * 100)}%`,
                  background: h === maxHour || h / maxHour > 0.85 ? "#5a4500" : "#cdb76e",
                  animation: `barup 0.9s cubic-bezier(0.2,0.7,0.2,1) ${i * 30}ms both`,
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-sm opacity-70">
            {["00", "06", "12", "18"].map((h) => (
              <span key={h}>{st.hour(h)}</span>
            ))}
          </div>
          <p className="mt-3 opacity-80">
            {st.lateNight(late, String(peak).padStart(2, "0"))}
          </p>
          <style>{`@keyframes barup{from{height:0}}`}</style>
        </div>
      </div>
    </>
  );
}

function Words({ draft, colors, label }: { draft: Draft; colors: (a: string) => string; label: (a: string) => string }) {
  const { t } = useI18n();
  const people = draft.stats.participants.slice(0, 4);
  return (
    <>
      <h1 className="text-[2rem] font-semibold leading-tight">{t.story.wordsTitle}</h1>
      <div className="mt-6 flex flex-col gap-3">
        <div className="rounded-3xl bg-[#bff0de] p-6 text-[#0f3d32]">
          <p className="text-xl font-semibold">{t.story.topWords}</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {people.map((p) => (
              <div key={p.alias}>
                <p className="font-semibold" style={{ color: colors(p.alias) }}>
                  {label(p.alias)}
                </p>
                {p.topWords.slice(0, 3).map(([w], i) => (
                  <p key={w} className="rise mt-1 text-xl" style={{ animationDelay: `${i * 150}ms` }}>
                    {w}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-3xl bg-[#fde8a8] p-6 text-[#4a3a00]">
          <p className="text-xl font-semibold">{t.story.topEmojis}</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {people.map((p) => (
              <div key={p.alias}>
                <p className="font-semibold" style={{ color: colors(p.alias) }}>
                  {label(p.alias)}
                </p>
                {p.topEmojis.slice(0, 3).map(([e], i) => (
                  <p key={e} className="mt-1 text-3xl" style={{ animation: `pop 0.4s ease-out ${300 + i * 150}ms both` }}>
                    {e}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function dayMessages(messages: Message[], which: "first" | "last", mediaLabel: string): BubbleItem[] {
  const day = isoDay(which === "first" ? messages[0].ts : messages[messages.length - 1].ts);
  const sameDay = messages.filter((m) => isoDay(m.ts) === day && (m.text || m.media));
  const pick = which === "first" ? sameDay.slice(0, 6) : sameDay.slice(-6);
  return pick.map((m) => ({ sender: m.sender, text: m.text || mediaLabel }));
}
