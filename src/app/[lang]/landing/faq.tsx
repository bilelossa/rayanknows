"use client";

import { useEffect, useRef, useState } from "react";
import { RayanAvatar } from "@/app/components/rayan";
import { useI18n } from "@/i18n/client";
import { Rich } from "@/i18n/rich";

/**
 * The FAQ as a chat with Rayan: questions are quick replies, tapping one sends it as your bubble,
 * Rayan types for a moment and answers. The first question is already answered on arrival.
 */
export function Faq() {
  const { t } = useI18n();
  const [asked, setAsked] = useState<number[]>([0]);
  const [typing, setTyping] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);
  // Follow the conversation once the visitor has asked something (not on arrival)
  useEffect(() => {
    if (typing === null && asked.length < 2) return;
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [asked, typing]);

  const ask = (i: number) => {
    if (typing !== null) return;
    setTyping(i);
    timer.current = setTimeout(() => {
      setAsked((a) => [...a, i]);
      setTyping(null);
    }, 750);
  };
  const left = t.faq.map((_, i) => i).filter((i) => !asked.includes(i) && i !== typing);

  return (
    <div className="overflow-hidden rounded-[28px] border border-line bg-chat shadow-[0_24px_60px_-34px_rgba(0,0,0,0.35)]">
      <div className="flex items-center gap-3 border-b border-black/5 bg-white px-4 py-3">
        <span className="relative">
          <RayanAvatar size={40} />
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-[#25d366]" />
        </span>
        <div>
          <p className="font-semibold leading-tight">Rayan</p>
          <p className="text-[13px] leading-tight text-muted">{t.home.online}</p>
        </div>
      </div>

      <div className="flex flex-col gap-2 px-3 py-4 sm:px-4">
        <Bubble from="rayan">{t.landing.faqHello}</Bubble>
        {asked.map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <Bubble from="me">{t.faq[i].q}</Bubble>
            <Bubble from="rayan">
              <Rich text={t.faq[i].a} />
            </Bubble>
          </div>
        ))}
        {typing !== null && (
          <>
            <Bubble from="me">{t.faq[typing].q}</Bubble>
            <div className="faq-in flex w-fit items-center gap-1 rounded-2xl rounded-tl-md bg-white px-3.5 py-3 shadow-[0_1px_1px_rgba(0,0,0,0.08)]" aria-hidden>
              {[0, 1, 2].map((d) => (
                <span key={d} className="faq-dot h-2 w-2 rounded-full bg-ink/40" style={{ animationDelay: `${d * 140}ms` }} />
              ))}
            </div>
          </>
        )}
        <div ref={end} />
      </div>

      {left.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-black/5 bg-white/60 px-3 py-3 backdrop-blur sm:px-4">
          {left.map((i) => (
            <button
              key={i}
              type="button"
              onClick={() => ask(i)}
              className="rounded-full border border-ink/15 bg-white px-3.5 py-2 text-left text-[14px] font-medium transition hover:-translate-y-0.5 hover:border-accent hover:text-accent active:scale-[0.97]"
            >
              {t.faq[i].q}
            </button>
          ))}
        </div>
      )}

      <style>{`
        .faq-in { animation: faq-in .45s cubic-bezier(.2,1.3,.4,1) both }
        @keyframes faq-in { from { opacity: 0; transform: translateY(10px) scale(.9) } to { opacity: 1; transform: none } }
        .faq-dot { animation: faq-dot 1s ease-in-out infinite }
        @keyframes faq-dot { 0%, 60%, 100% { transform: none; opacity: .5 } 30% { transform: translateY(-4px); opacity: 1 } }
        @media (prefers-reduced-motion: reduce) { .faq-in, .faq-dot { animation: none } }
      `}</style>
    </div>
  );
}

function Bubble({ from, children }: { from: "me" | "rayan"; children: React.ReactNode }) {
  const me = from === "me";
  return (
    <div
      className={`faq-in max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
        me ? "self-end rounded-tr-md bg-bubble-me font-medium" : "self-start rounded-tl-md bg-white"
      }`}
      style={{ transformOrigin: me ? "right bottom" : "left bottom" }}
    >
      {children}
    </div>
  );
}
