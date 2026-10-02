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

/** WhatsApp-style thread. `me` sits on the right in green; others on the left with their name. */
export function ChatThread({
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
