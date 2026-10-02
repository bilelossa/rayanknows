"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar } from "@/app/components/calendar";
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

function Reading({ draft, colors }: { draft: Draft; colors: (a: string) => string }) {
  const { t, num } = useI18n();
  const total = draft.stats.totalMessages;
  const read = useCountUp(total, READING_MS);
  // A spread of real messages scrolls under the counter
  const sample = useMemo(() => {
    const withText = draft.chat.messages.filter((m) => m.text && m.text.length < 140);
    const step = Math.max(1, Math.floor(withText.length / 90));
    return withText.filter((_, i) => i % step === 0).slice(0, 90);
  }, [draft.chat.messages]);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setOffset((o) => (o + 1) % Math.max(1, sample.length - 7)), 180);
    return () => clearInterval(t);
  }, [sample.length]);

  const items: BubbleItem[] = sample.slice(offset, offset + 7).map((m) => ({
    sender: m.sender,
    text: m.text,
    time: new Date(m.ts).toISOString().slice(11, 16),
  }));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pt-8">
      <Image src="/rayan/lecture.webp" alt="" width={800} height={800} priority className="mx-auto h-36 w-36 rounded-full object-cover" />
      <p className="mt-3 text-center text-lg text-muted">{t.story.reading}</p>
      <p className="text-center text-6xl font-bold tabular-nums sm:text-7xl">{num(read)}</p>
      <p className="mt-2 text-center text-lg text-muted">{t.story.ofMessages(num(total))}</p>
      <div className="mx-auto mt-6 h-3 w-full max-w-md overflow-hidden rounded-full bg-soft">
        <div className="h-full rounded-full bg-[#4f8ff7]" style={{ width: `${(read / total) * 100}%` }} />
      </div>
      <div className="relative mt-10 overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-[#4f8ff7] shadow-[0_0_24px_6px_rgba(79,143,247,0.45)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-24 bg-gradient-to-t from-paper" />
        <ChatThread items={items} me={draft.me} names={draft.chat.participants} colors={colors} />
      </div>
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
