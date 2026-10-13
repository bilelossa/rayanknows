"use client";

import { useRouter } from "next/navigation";
import { fileFacts, httpCode, logIssue } from "@/lib/client-issues";
import { useEffect, useMemo, useRef, useState } from "react";
import { FlowAnswers, FlowButton, FlowHeader, RayanSays } from "@/app/components/flow";
import { RayanClip } from "@/app/components/rayan-clip";
import { ChatThread, colorFor, CountUp, useCountUp, type BubbleItem, type ChatLook } from "@/app/components/motion";
import { InstagramIcon } from "../landing/demo";
import { useI18n } from "@/i18n/client";
import { errorText } from "@/i18n/errors";
import { isoDay } from "@/lib/chat/stats";
import { track } from "@/lib/pixel";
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
      const facts = { ...fileFacts(draft.file), messages: draft.stats.totalMessages, source: draft.chat.source };
      const res = await fetch("/api/chats", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        logIssue("start.upload", httpCode(res.status, data.error), { extra: { ...facts, status: res.status } });
        return setError(errorText(t, data.error));
      }
      setId(data.id);
      track("Lead", { content_category: draft.kind }, data.id);
      const preview = await fetch(`/api/chats/${data.id}/preview`, { method: "POST" });
      // Daily free-preview limit reached: still let them through to buy the full report
      // 402: they already had their free preview (lib/free-preview.ts); the chat page offers the report
      if (!preview.ok && preview.status !== 429 && preview.status !== 402) {
        const err = (await preview.json().catch(() => ({}))).error;
        logIssue("start.preview", httpCode(preview.status, err), { chatId: data.id, extra: { status: preview.status } });
        return setError(errorText(t, err, "previewFailed"));
      }
      setPreviewReady(true);
    })().catch((e: unknown) => {
      logIssue("start.upload", "connection", { message: String(e), extra: { ...fileFacts(draft.file), messages: draft.stats.totalMessages } });
      setError(t.errors.connection);
    });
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
      <FlowHeader step={slide} total={SLIDES} onBack={() => setSlide(Math.max(0, slide - 1))} />

      <main key={slide} className="mx-auto w-full max-w-xl flex-1 md:flex-none px-5 pb-36 md:pb-2 pt-7">
        {slide === 0 && (
          <>
            <RayanSays hint={st.calendarHint}>{st.calendarTitle}</RayanSays>
            <FlowAnswers className="mt-7">
              <Waves daily={draft.stats.daily} busiest={draft.stats.busiestDay} longDate={longDate} />
            </FlowAnswers>
          </>
        )}
        {slide === 1 && <Rhythm draft={draft} colors={colors} label={label} />}
        {(slide === 2 || slide === 3) && (
          <>
            <RayanSays hint={slide === 3 && draft.chat.source === "instagram" ? st.endsHintInstagram : undefined}>
              {slide === 2 ? st.startedTitle : st.endsTitle}
            </RayanSays>
            <FlowAnswers className="mt-7">
              <DayFrame
                look={draft.chat.source === "instagram" ? "instagram" : "whatsapp"}
                date={longDate(slide === 2 ? draft.chat.messages[0].ts : draft.chat.messages[draft.chat.messages.length - 1].ts)}
                people={draft.stats.participants
                  // Instagram's header only names the other side
                  .filter((p) => draft.chat.source !== "instagram" || p.alias !== draft.me)
                  .slice(0, 3)
                  .map((p) => ({ alias: p.alias, color: colors(p.alias), name: label(p.alias) }))}
              >
                <ChatThread
                  look={draft.chat.source === "instagram" ? "instagram" : "whatsapp"}
                  items={dayMessages(draft.chat.messages, slide === 2 ? "first" : "last", st.media)}
                  me={draft.me}
                  names={draft.chat.participants}
                  colors={colors}
                  animate
                />
              </DayFrame>
            </FlowAnswers>
          </>
        )}
        {slide === 4 && <Words draft={draft} colors={colors} label={label} />}
      </main>

      <FlowButton
        label={!last ? t.common.continue : id && previewReady ? st.seeVerdict : st.finishing}
        disabled={last && !(id && previewReady)}
        onClick={() => (last ? router.push(path(`/c/${id}`)) : setSlide(slide + 1))}
        accent={last}
      />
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

/** Messages per week (or per fortnight / month on long chats) as rising bars, the record day pinned */
export function Waves({ daily, busiest, longDate }: { daily: Record<string, number>; busiest: { date: string; messages: number } | null; longDate: (ts: number) => string }) {
  const { t, num } = useI18n();
  const st = t.story;
  const days = Object.keys(daily).sort();
  if (!days.length) return null;
  const DAY = 86_400_000;
  const start = Date.parse(days[0]);
  const span = Math.max(1, Math.round((Date.parse(days[days.length - 1]) - start) / DAY) + 1);
  // At most ~90 bars, whatever the length of the chat
  const bucket = Math.max(7, Math.ceil(span / 90 / 7) * 7);
  const bars: number[] = Array(Math.ceil(span / bucket)).fill(0);
  for (const d of days) bars[Math.floor((Date.parse(d) - start) / DAY / bucket)] += daily[d];
  const max = Math.max(...bars);
  const peak = busiest ? Math.floor((Date.parse(busiest.date) - start) / DAY / bucket) : bars.indexOf(max);
  const years = bars
    .map((_, i) => new Date(start + i * bucket * DAY).getUTCFullYear())
    .map((y, i, all) => (i === 0 || y !== all[i - 1] ? { i, y } : null))
    .filter((x): x is { i: number; y: number } => !!x);

  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-white p-5 shadow-[0_24px_50px_-34px_rgba(0,0,0,0.4)]">
      <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-muted">{st.calendar}</p>
      {busiest && (
        <div className="pop mt-3 inline-flex items-center gap-2 rounded-full bg-[#fff3ec] py-1.5 pl-1.5 pr-4" style={{ animationDelay: "1.6s" }}>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[13px] text-white">★</span>
          <span className="text-[14px]">
            <b>{st.recordDay}</b> · {num(busiest.messages)} {st.messagesOn(longDate(Date.parse(busiest.date)))}
          </span>
        </div>
      )}
      <div className="relative mt-5 flex h-44 items-end gap-[2px]">
        {[0.25, 0.5, 0.75].map((g) => (
          <span key={g} aria-hidden className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${g * 100}%` }} />
        ))}
        {bars.map((v, i) => (
          <span
            key={i}
            className="wave-bar relative flex-1 rounded-t-[3px]"
            style={{
              height: `${Math.max(v ? 4 : 1.5, (v / max) * 100)}%`,
              background: i === peak ? "#ff5a1f" : v ? "#ffc7ab" : "#f3efeb",
              animationDelay: `${300 + (i / bars.length) * 1100}ms`,
            }}
          >
            {i === peak && <span className="pop absolute -top-3 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-accent ring-4 ring-accent/20" style={{ animationDelay: "1.5s" }} />}
          </span>
        ))}
      </div>
      <div className="relative mt-2 h-4 text-[11px] font-semibold text-muted">
        {years.map(({ i, y }) => (
          <span key={y} className="absolute" style={{ left: `${(i / bars.length) * 100}%` }}>
            {y}
          </span>
        ))}
      </div>
      <style>{`
        .wave-bar { transform-origin: bottom; animation: wave-bar .7s cubic-bezier(.2,1.3,.4,1) both }
        @keyframes wave-bar { from { transform: scaleY(0) } }
        @media (prefers-reduced-motion: reduce) { .wave-bar { animation: none } }
      `}</style>
    </div>
  );
}

/** A reply time in the unit that makes sense: "9 s", "4 min", "2 h", counting up */
function Duration({ seconds, delayMs }: { seconds: number; delayMs: number }) {
  const { intl } = useI18n();
  const [unit, value] = seconds < 60 ? (["second", seconds] as const) : seconds < 3600 ? (["minute", Math.round(seconds / 60)] as const) : (["hour", Math.round(seconds / 360) / 10] as const);
  const shown = useCountUp(Math.round(value * 10), 1400, delayMs) / 10;
  const parts = new Intl.NumberFormat(intl, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: 1 }).formatToParts(shown);
  return (
    <span className="whitespace-nowrap text-[14px]">
      {parts.map((p, i) => (p.type === "integer" || p.type === "decimal" || p.type === "fraction" ? <b key={i}>{p.value}</b> : <span key={i}>{p.value}</span>))}
    </span>
  );
}

export function Rhythm({ draft, colors, label }: { draft: Draft; colors: (a: string) => string; label: (a: string) => string }) {
  const { t } = useI18n();
  const st = t.story;
  const s = draft.stats;
  // Reply time when the other one reaches out after a silence: live back-and-forth would make everyone "a few seconds"
  const racers = s.participants.slice(0, 4).filter((p) => p.medianRelaunchReplySeconds !== null);
  const people = racers.length ? racers : s.participants.slice(0, 4);
  const times = people.map((p) => Math.max(1, p.medianRelaunchReplySeconds ?? p.medianReplySeconds ?? Math.round((p.medianReplyMinutes ?? 0) * 60)));
  const fastest = Math.min(...times);
  const maxHour = Math.max(...s.hours, 1);
  const late = Math.round(((s.hours[22] + s.hours[23] + s.hours[0] + s.hours[1] + s.hours[2]) / s.totalMessages) * 100);
  const peak = s.hours.indexOf(maxHour);

  return (
    <>
      <RayanSays>{st.rhythmTitle}</RayanSays>
      <FlowAnswers className="mt-7 flex flex-col gap-3">
        {/* Reply race: the quickest to answer runs the furthest */}
        <div className="rounded-[28px] border border-line bg-white p-5">
          <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-muted">{st.medianReply}</p>
          <p className="mt-1 text-[13px] text-muted">{st.replyHint}</p>
          <div className="mt-4 flex flex-col gap-3">
            {people.map((p, i) => {
              // 1 for the fastest, closer to 0 the slower
              const reach = fastest / times[i];
              return (
                <div key={p.alias} className="relative h-12 rounded-full bg-soft">
                  <span
                    className="race-run absolute top-1/2 flex -translate-y-1/2 items-center gap-2"
                    style={{ ["--p" as string]: reach, animationDelay: `${500 + i * 150}ms` }}
                  >
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[15px] font-bold text-white ring-2 ring-white"
                      style={{ background: colors(p.alias) }}
                    >
                      {label(p.alias).charAt(0).toUpperCase()}
                    </span>
                    <Duration seconds={times[i]} delayMs={500 + i * 150} />
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            {people.map((p) => (
              <span key={p.alias} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors(p.alias) }} />
                {label(p.alias)}
              </span>
            ))}
          </div>
        </div>

        {/* 24-hour clock */}
        <div className="rounded-[28px] border border-line bg-white p-5">
          <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-muted">{st.byHour}</p>
          <div className="relative mx-auto mt-2 h-[230px] w-[230px]">
            <svg viewBox="0 0 230 230" className="absolute inset-0" aria-hidden>
              <circle cx="115" cy="115" r="52" fill="#fff8f3" stroke="#f3ece6" />
              {s.hours.map((h, i) => {
                const a = ((i / 24) * 360 - 90) * (Math.PI / 180);
                const len = 6 + (h / maxHour) * 52;
                const hot = h / maxHour > 0.8;
                return (
                  <line
                    key={i}
                    className="clock-bar"
                    x1={115 + Math.cos(a) * 58}
                    y1={115 + Math.sin(a) * 58}
                    x2={115 + Math.cos(a) * (58 + len)}
                    y2={115 + Math.sin(a) * (58 + len)}
                    stroke={hot ? "#ff5a1f" : "#ffc7ab"}
                    strokeWidth="8"
                    strokeLinecap="round"
                    style={{ animationDelay: `${400 + i * 35}ms` }}
                  />
                );
              })}
              {["00", "06", "12", "18"].map((h, k) => (
                <text key={h} x={115 + [0, 1, 0, -1][k] * 40} y={115 + [-1, 0, 1, 0][k] * 40 + 4} textAnchor="middle" fontSize="10" fill="#9a948f" fontWeight="600">
                  {h}
                </text>
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[1.6rem] font-extrabold leading-none">{st.hour(String(peak).padStart(2, "0"))}</span>
            </div>
          </div>
          <p className="mt-2 text-center text-[15px] text-muted">{st.lateNight(late, String(peak).padStart(2, "0"))}</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[28px] border border-line bg-white p-5">
            <span className="text-2xl">🔥</span>
            <p className="mt-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-muted">{st.streak}</p>
            <p className="mt-1">
              <CountUp value={s.longestStreakDays} className="text-4xl font-extrabold text-accent" /> <span className="text-muted">{st.days}</span>
            </p>
          </div>
          <div className="rounded-[28px] border border-line bg-white p-5">
            <span className="text-2xl">🤐</span>
            <p className="mt-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-muted">{st.longestSilence}</p>
            {s.longestSilence ? (
              <p className="mt-1">
                <CountUp value={Math.round(s.longestSilence.days)} className="text-4xl font-extrabold text-accent" /> <span className="text-muted">{st.days}</span>
              </p>
            ) : (
              <p className="mt-1 text-[15px]">{st.neverSilent}</p>
            )}
          </div>
        </div>
      </FlowAnswers>
      <style>{`
        .race-run { left: calc((100% - 132px) * var(--p) + 4px); animation: race-run 1.4s cubic-bezier(.3,.9,.3,1) both }
        @keyframes race-run { from { left: 4px } }
        .clock-bar { opacity: 0; animation: clock-bar .45s ease-out both }
        @keyframes clock-bar { to { opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .race-run, .clock-bar { animation: none; opacity: 1 } }
      `}</style>
    </>
  );
}

/** A day of the chat, framed like the app it came from: participants on top, the date, the bubbles */
export function DayFrame({
  date,
  people,
  look = "whatsapp",
  children,
}: {
  date: string;
  people: { alias: string; color: string; name: string }[];
  look?: ChatLook;
  children: React.ReactNode;
}) {
  if (look === "instagram") {
    const shown = people.slice(0, 2);
    return (
      <div className="overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_50px_-34px_rgba(0,0,0,0.4)]">
        <div className="flex items-center gap-3 border-b border-[#efefef] px-4 py-3">
          <span className="rounded-full p-[2px]" style={{ background: "linear-gradient(45deg, #feda75, #fa7e1e, #d62976, #962fbf, #4f5bd5)" }}>
            <span className="flex rounded-full bg-white p-[2px]">
              <span className="flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold text-white" style={{ background: shown[shown.length - 1]?.color }}>
                {shown[shown.length - 1]?.name.charAt(0).toUpperCase()}
              </span>
            </span>
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate font-semibold">{people.map((p) => p.name).join(", ")}</span>
            <span className="flex items-center gap-1 text-[12px] text-muted">
              <InstagramIcon className="h-3.5 w-3.5" /> Instagram
            </span>
          </span>
        </div>
        <p className="pop pt-4 text-center text-[12px] font-semibold text-muted">{date}</p>
        {children}
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-chat shadow-[0_24px_50px_-34px_rgba(0,0,0,0.4)]">
      <div className="flex items-center gap-3 border-b border-black/5 bg-white px-4 py-3">
        <span className="flex -space-x-2">
          {people.map((p) => (
            <span key={p.alias} className="flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold text-white ring-2 ring-white" style={{ background: p.color }}>
              {p.name.charAt(0).toUpperCase()}
            </span>
          ))}
        </span>
        <span className="truncate font-semibold">{people.map((p) => p.name).join(", ")}</span>
      </div>
      <div className="flex justify-center pt-4">
        <span className="pop rounded-lg bg-white/90 px-3 py-1 text-[13px] font-medium text-muted shadow-[0_1px_1px_rgba(0,0,0,0.08)]">📍 {date}</span>
      </div>
      {children}
    </div>
  );
}

export function Words({ draft, colors, label }: { draft: Draft; colors: (a: string) => string; label: (a: string) => string }) {
  const { t } = useI18n();
  const st = t.story;
  const people = draft.stats.participants.slice(0, 4);
  const SIZES = ["text-[1.7rem]", "text-[1.3rem]", "text-[1.08rem]"];
  return (
    <>
      <RayanSays>{st.wordsTitle}</RayanSays>
      <FlowAnswers className="mt-7 flex flex-col gap-3">
        {people.map((p, k) => (
          <div key={p.alias} className="rounded-[28px] border border-line bg-white p-5">
            <p className="flex items-center gap-2 font-bold" style={{ color: colors(p.alias) }}>
              <span className="h-3 w-3 rounded-full" style={{ background: colors(p.alias) }} />
              {label(p.alias)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {p.topWords.slice(0, 3).map(([w], i) => (
                <span
                  key={w}
                  className={`word-chip rounded-2xl px-3 py-1 font-serif ${SIZES[i]}`}
                  style={{ background: `${colors(p.alias)}1f`, ["--r" as string]: `${(i % 2 ? 1 : -1) * (2 + i)}deg`, animationDelay: `${500 + k * 200 + i * 120}ms` }}
                >
                  {w}
                </span>
              ))}
            </div>
            {p.topEmojis.length > 0 && (
              <div className="mt-4 flex gap-4 border-t border-line pt-3">
                {p.topEmojis.slice(0, 3).map(([e, n], i) => (
                  <span key={e} className="flex items-baseline gap-1" style={{ animation: `pop 0.45s cubic-bezier(.2,1.6,.4,1) ${800 + k * 200 + i * 130}ms both` }}>
                    <span className="text-3xl">{e}</span>
                    <span className="text-[12px] font-semibold text-muted">×{n}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </FlowAnswers>
      <style>{`
        .word-chip { transform: rotate(var(--r)); animation: word-chip .5s cubic-bezier(.2,1.5,.4,1) both }
        @keyframes word-chip { from { opacity: 0; transform: scale(.4) rotate(calc(var(--r) * 4)) } }
        @media (prefers-reduced-motion: reduce) { .word-chip { animation: none } }
      `}</style>
    </>
  );
}

export function dayMessages(messages: Message[], which: "first" | "last", mediaLabel: string): BubbleItem[] {
  const day = isoDay(which === "first" ? messages[0].ts : messages[messages.length - 1].ts);
  const sameDay = messages.filter((m) => isoDay(m.ts) === day && (m.text || m.media));
  const pick = which === "first" ? sameDay.slice(0, 6) : sameDay.slice(-6);
  return pick.map((m) => ({ sender: m.sender, text: m.text || mediaLabel }));
}
