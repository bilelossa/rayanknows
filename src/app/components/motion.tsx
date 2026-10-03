"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Animates from 0 to `target` with an ease-out curve. */
export function useCountUp(target: number, durationMs = 1400, delayMs = 0) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) {
      const id = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(id);
    }
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now + delayMs;
      const t = Math.min(1, Math.max(0, (now - start) / durationMs));
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs, delayMs]);
  return value;
}

export function CountUp({ value, durationMs, delayMs, className }: { value: number; durationMs?: number; delayMs?: number; className?: string }) {
  const n = useCountUp(value, durationMs, delayMs);
  const { num } = useI18n();
  return <span className={`tabular-nums ${className ?? ""}`}>{num(n)}</span>;
}

const PALETTE = ["#20b8a6", "#3b82f6", "#e1306c", "#f59e0b", "#8b5cf6", "#10b981", "#ef4444", "#0ea5e9"];

/** Stable colour per participant, in the order they appear */
export function colorFor(alias: string, order: string[]) {
  const i = order.indexOf(alias);
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}

export function Avatar({ name, color, size = 48 }: { name: string; color: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export type BubbleItem = { sender: string | null; text: string; time?: string };

export type ChatLook = "whatsapp" | "instagram";

/** Instagram's sent-message gradient */
const IG_SENT = "linear-gradient(160deg, #a033ff 0%, #6c4bf5 55%, #3b7bff 100%)";

/**
 * A thread drawn like the app it came from. WhatsApp: beige wall, green bubbles on the right, names in colour.
 * Instagram: white, grey bubbles with the sender's round avatar, purple-blue gradient for yours.
 */
export function ChatThread({
  items,
  me,
  names,
  colors,
  animate = false,
  title,
  look = "whatsapp",
}: {
  items: BubbleItem[];
  me: string | null;
  names: Record<string, string>;
  colors: (alias: string) => string;
  animate?: boolean;
  title?: string;
  look?: ChatLook;
}) {
  if (look === "instagram") {
    const group = Object.keys(names).length > 2;
    return (
      <div className="flex flex-col gap-[3px] rounded-3xl bg-white p-4 sm:p-5">
        {title && <p className="mb-3 text-center text-[12px] font-semibold text-muted">{title}</p>}
        {items.map((b, j) => {
          const mine = !!b.sender && b.sender === me;
          const first = items[j - 1]?.sender !== b.sender;
          const last = items[j + 1]?.sender !== b.sender;
          const name = b.sender ? (names[b.sender] ?? b.sender) : "";
          return (
            <div
              key={j}
              className={`${animate ? "rise" : ""} flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${first && j ? "mt-2" : ""}`}
              style={animate ? { animationDelay: `${j * 120}ms` } : undefined}
            >
              {!mine && (
                <span className="w-7 shrink-0">
                  {last && b.sender && (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: colors(b.sender) }}>
                      {name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </span>
              )}
              <div className="flex max-w-[78%] flex-col">
                {!mine && group && first && <p className="mb-0.5 ml-3 text-[11px] text-muted">{name}</p>}
                <p
                  className={`whitespace-pre-wrap break-words px-3.5 py-2 text-[15px] leading-snug ${mine ? "text-white" : "bg-[#efefef] text-ink"} ${
                    mine ? `rounded-[22px] ${!first ? "rounded-tr-md" : ""} ${!last ? "rounded-br-md" : ""}` : `rounded-[22px] ${!first ? "rounded-tl-md" : ""} ${!last ? "rounded-bl-md" : ""}`
                  }`}
                  style={mine ? { background: IG_SENT } : undefined}
                >
                  {b.text}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return <WhatsAppThread items={items} me={me} names={names} colors={colors} animate={animate} title={title} />;
}

/** WhatsApp-style thread. `me` sits on the right in green; others on the left with their name. */
function WhatsAppThread({
  items,
  me,
  names,
  colors,
  animate = false,
  title,
}: {
  items: BubbleItem[];
  me: string | null;
  names: Record<string, string>;
  colors: (alias: string) => string;
  animate?: boolean;
  title?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5 rounded-3xl bg-chat p-4 sm:p-5">
      {title && <p className="mb-2 text-xl font-semibold">{title}</p>}
      {items.map((b, j) => {
        const mine = !!b.sender && b.sender === me;
        const showName = !!b.sender && !mine && items[j - 1]?.sender !== b.sender;
        return (
          <div
            key={j}
            className={`${animate ? "rise" : ""} max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] leading-snug shadow-[0_1px_1px_rgba(0,0,0,0.08)] ${
              mine ? "self-end rounded-tr-md bg-bubble-me" : "self-start rounded-tl-md bg-white"
            }`}
            style={animate ? { animationDelay: `${j * 120}ms` } : undefined}
          >
            {showName && (
              <p className="text-[13px] font-semibold" style={{ color: colors(b.sender!) }}>
                {names[b.sender!] ?? b.sender}
              </p>
            )}
            <p className="whitespace-pre-wrap break-words">{b.text}</p>
            {b.time && <p className="mt-0.5 text-right text-[11px] text-muted">{b.time}</p>}
          </div>
        );
      })}
    </div>
  );
}
