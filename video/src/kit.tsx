import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BEAT, C, sans } from "./theme";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0 -> 1 spring starting at `at` (frames). Snappy by default, bouncier with lower damping. */
export function useSpring(at: number, config: { damping?: number; stiffness?: number; mass?: number } = {}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - at, fps, config: { damping: 14, stiffness: 170, mass: 0.8, ...config } });
}

/** Linear 0 -> 1 between two frames, eased */
export function useProgress(from: number, to: number, ease = Easing.bezier(0.2, 0.8, 0.2, 1)) {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, to], [0, 1], { ...clamp, easing: ease });
}

/** 1 on every kick, decaying to 0 over the beat (for pulses synced to the music) */
export function useKick(from = 0, to = Infinity, every = BEAT) {
  const frame = useCurrentFrame();
  if (frame < from || frame >= to) return 0;
  const t = (frame - from) % every;
  return Math.exp(-t / 3.2);
}

/** Camera shake that dies out after an impact */
export function useShake(at: number, strength = 26, length = 14) {
  const frame = useCurrentFrame();
  const t = frame - at;
  if (t < 0 || t > length) return { x: 0, y: 0, r: 0 };
  const k = (1 - t / length) ** 2 * strength;
  return { x: Math.sin(t * 2.7) * k, y: Math.cos(t * 3.3) * k * 0.8, r: Math.sin(t * 1.9) * k * 0.04 };
}

export function Shake({ at, strength, length, children }: { at: number[]; strength?: number; length?: number; children: ReactNode }) {
  const shakes = at.map((a) => useShake(a, strength, length)); // eslint-disable-line react-hooks/rules-of-hooks -- fixed-length list
  const x = shakes.reduce((s, v) => s + v.x, 0);
  const y = shakes.reduce((s, v) => s + v.y, 0);
  const r = shakes.reduce((s, v) => s + v.r, 0);
  return <AbsoluteFill style={{ transform: `translate(${x}px, ${y}px) rotate(${r}deg)` }}>{children}</AbsoluteFill>;
}

/** White flash on an impact */
export function Flash({ at, length = 9, color = "#fff" }: { at: number; length?: number; color?: string }) {
  const frame = useCurrentFrame();
  const o = interpolate(frame - at, [0, 1, length], [0, 0.95, 0], clamp);
  return o > 0 ? <AbsoluteFill style={{ background: color, opacity: o, pointerEvents: "none" }} /> : null;
}

/** Typed text with a blinking caret */
export function Typed({ text, from, speed = 1.3, style, caretColor = C.ink }: { text: string; from: number; speed?: number; style?: CSSProperties; caretColor?: string }) {
  const frame = useCurrentFrame();
  const chars = [...text];
  const n = Math.max(0, Math.min(chars.length, Math.floor((frame - from) * speed)));
  const typing = frame >= from && n < chars.length;
  const blink = Math.floor(frame / 8) % 2 === 0;
  return (
    <span style={style}>
      {chars.slice(0, n).join("")}
      {(typing || (frame >= from && blink && frame < from + chars.length / speed + 20)) && (
        <span style={{ display: "inline-block", width: 5, height: "0.85em", background: caretColor, marginLeft: 4, transform: "translateY(0.1em)" }} />
      )}
    </span>
  );
}

/** Counts from 0 to `to` between two frames, formatted per language */
export function CountUp({ to, from, length = 30, locale, style }: { to: number; from: number; length?: number; locale: string; style?: CSSProperties }) {
  const p = useProgress(from, from + length, Easing.out(Easing.cubic));
  return <span style={{ fontVariantNumeric: "tabular-nums", ...style }}>{Math.round(to * p).toLocaleString(locale)}</span>;
}

/** Words that slam in one after the other */
export function Slam({ words, at, style, wordStyle }: { words: string[]; at: number[]; style?: CSSProperties; wordStyle?: (i: number) => CSSProperties }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 0.28em", ...style }}>
      {words.map((w, i) => {
        const s = spring({ frame: frame - at[i], fps, config: { damping: 11, stiffness: 220, mass: 0.6 } });
        const blur = interpolate(frame - at[i], [0, 5], [18, 0], clamp);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: frame >= at[i] ? 1 : 0,
              transform: `scale(${interpolate(s, [0, 1], [1.9, 1])}) translateY(${interpolate(s, [0, 1], [-40, 0])}px)`,
              filter: `blur(${blur}px)`,
              ...wordStyle?.(i),
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
}

/** WhatsApp bubble, built like the site's ChatThread */
export function Bubble({ me, name, text, scale = 1, style }: { me: boolean; name?: string; text: string; scale?: number; style?: CSSProperties }) {
  return (
    <div
      style={{
        background: me ? C.me : C.paper,
        borderRadius: 40 * scale,
        borderTopRightRadius: me ? 12 * scale : 40 * scale,
        borderTopLeftRadius: me ? 40 * scale : 12 * scale,
        padding: `${20 * scale}px ${32 * scale}px`,
        boxShadow: "0 2px 3px rgba(0,0,0,0.08), 0 18px 40px -18px rgba(0,0,0,0.25)",
        fontFamily: sans,
        fontSize: 46 * scale,
        lineHeight: 1.25,
        color: C.ink,
        maxWidth: 820 * scale,
        ...style,
      }}
    >
      {name && <div style={{ fontSize: 30 * scale, fontWeight: 600, color: C.teal, marginBottom: 2 * scale }}>{name}</div>}
      {text}
    </div>
  );
}

/** Rounded WhatsApp logo */
export function WhatsApp({ size = 120 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size}>
      <rect width="48" height="48" rx="12" fill="#25D366" />
      <path
        fill="#fff"
        d="M24 10.5c-7.5 0-13.5 6-13.5 13.4 0 2.4.6 4.7 1.8 6.7L10.4 37.5l7.1-1.9c1.9 1.1 4.1 1.6 6.4 1.6h.1c7.4 0 13.5-6 13.5-13.4S31.4 10.5 24 10.5Zm0 24.4c-2 0-4-.5-5.7-1.6l-.4-.2-4.2 1.1 1.1-4.1-.3-.4c-1.2-1.8-1.8-3.8-1.8-5.9 0-6.1 5-11.1 11.2-11.1 3 0 5.8 1.2 7.9 3.3 2.1 2.1 3.3 4.9 3.3 7.9 0 6.1-5 11-11.1 11Zm6.1-8.3c-.3-.2-2-1-2.3-1.1-.3-.1-.5-.2-.8.2-.2.3-.9 1.1-1.1 1.3-.2.2-.4.3-.7.1-.3-.2-1.4-.5-2.7-1.7-1-.9-1.7-2-1.9-2.3-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.3.3-.6.1-.2 0-.4 0-.6l-1-2.5c-.3-.7-.5-.6-.8-.6h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.2 1.4 3.4c.2.2 2.3 3.6 5.7 5 .8.3 1.4.5 1.9.7.8.3 1.5.2 2.1.1.6-.1 2-.8 2.2-1.6.3-.8.3-1.5.2-1.6-.1-.2-.3-.3-.6-.4Z"
      />
    </svg>
  );
}

/** Film grain + vignette over everything, for a filmed rather than flat look */
export function Grain({ dark = false }: { dark?: boolean }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: `radial-gradient(120% 80% at 50% 45%, transparent 55%, rgba(0,0,0,${dark ? 0.45 : 0.16}) 100%)` }} />
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, opacity: 0.07, mixBlendMode: "overlay" }}>
        <filter id={`g${frame % 4}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 4} stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#g${frame % 4})`} />
      </svg>
    </AbsoluteFill>
  );
}

export const kickPulse = (k: number, amount = 0.03) => 1 + k * amount;
