"use client";

import { useState } from "react";
import { DayFrame, dayMessages, Rhythm, Waves, Words } from "@/app/[lang]/start/story";
import { FlowAnswers, FlowButton, FlowHeader, RayanSays } from "@/app/components/flow";
import { ChatThread, colorFor } from "@/app/components/motion";
import { useI18n } from "@/i18n/client";
import type { ChatStats } from "@/lib/chat/stats";
import type { ParsedChat } from "@/lib/chat/types";

export function StoryPreview({ chat, stats, me }: { chat: ParsedChat; stats: ChatStats; me: string }) {
  const { t, intl } = useI18n();
  const st = t.story;
  const [slide, setSlide] = useState(0);
  const order = stats.participants.map((p) => p.alias);
  const colors = (a: string) => colorFor(a, order);
  const label = (a: string) => (a === me ? t.common.me : a);
  const draft = { chat, stats, me, file: new File([], "x"), kind: "couple" as const, lang: "fr" as const, note: "", email: "", names: {} };
  const longDate = (ts: number) => new Date(ts).toLocaleDateString(intl, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="flex min-h-dvh flex-col">
      <FlowHeader step={slide} total={5} onBack={() => setSlide(Math.max(0, slide - 1))} />
      <main key={slide} className="mx-auto w-full max-w-xl flex-1 md:flex-none px-5 pb-36 md:pb-2 pt-7">
        {slide === 0 && (
          <>
            <RayanSays hint={st.calendarHint}>{st.calendarTitle}</RayanSays>
            <FlowAnswers className="mt-7">
              <Waves daily={stats.daily} busiest={stats.busiestDay} longDate={longDate} />
            </FlowAnswers>
          </>
        )}
        {slide === 1 && <Rhythm draft={draft} colors={colors} label={label} />}
        {(slide === 2 || slide === 3) && (
          <>
            <RayanSays>{slide === 2 ? st.startedTitle : st.endsTitle}</RayanSays>
            <FlowAnswers className="mt-7">
              <DayFrame
                look={chat.source === "instagram" ? "instagram" : "whatsapp"}
                date={longDate(slide === 2 ? chat.messages[0].ts : chat.messages[chat.messages.length - 1].ts)}
                people={stats.participants
                  .filter((p) => chat.source !== "instagram" || p.alias !== me)
                  .slice(0, 3)
                  .map((p) => ({ alias: p.alias, color: colors(p.alias), name: label(p.alias) }))}
              >
                <ChatThread
                  look={chat.source === "instagram" ? "instagram" : "whatsapp"}
                  items={dayMessages(chat.messages, slide === 2 ? "first" : "last", st.media)}
                  me={me}
                  names={chat.participants}
                  colors={colors}
                  animate
                />
              </DayFrame>
            </FlowAnswers>
          </>
        )}
        {slide === 4 && <Words draft={draft} colors={colors} label={label} />}
      </main>
      <FlowButton label={t.common.continue} onClick={() => setSlide((slide + 1) % 5)} />
    </div>
  );
}
