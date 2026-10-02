import type { CSSProperties } from "react";
import { C, sans } from "../theme";
import { IG_LINEAR, IG_ME } from "./copy";

/** Instagram glyph on its gradient */
export function InstagramLogo({ size = 120 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size}>
      <defs>
        <radialGradient id="ig-logo" cx="0.3" cy="1.07" r="1.3">
          <stop offset="0" stopColor="#fdf497" />
          <stop offset="0.08" stopColor="#fdf497" />
          <stop offset="0.45" stopColor="#fd5949" />
          <stop offset="0.6" stopColor="#d6249f" />
          <stop offset="0.9" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#ig-logo)" />
      <rect x="11" y="11" width="26" height="26" rx="8" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="24" cy="24" r="6.2" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="31.6" cy="16.4" r="1.9" fill="#fff" />
    </svg>
  );
}

/** A DM bubble the way Instagram draws it: gradient for mine, grey for theirs */
export function DmBubble({ me, text, scale = 1, style }: { me: boolean; text: string; scale?: number; style?: CSSProperties }) {
  return (
    <div
      style={{
        background: me ? IG_ME : "#efefef",
        color: me ? "#fff" : C.ink,
        borderRadius: 44 * scale,
        padding: `${22 * scale}px ${34 * scale}px`,
        fontFamily: sans,
        fontSize: 46 * scale,
        lineHeight: 1.25,
        maxWidth: 780 * scale,
        boxShadow: me ? "0 18px 40px -18px rgba(90,60,255,0.6)" : "0 2px 3px rgba(0,0,0,0.06)",
        ...style,
      }}
    >
      {text}
    </div>
  );
}

/** Profile picture with the story ring */
export function StoryAvatar({ size = 110, letter = "J" }: { size?: number; letter?: string }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", padding: size * 0.05, background: IG_LINEAR }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "50%",
          border: `${size * 0.04}px solid #fff`,
          background: "linear-gradient(135deg, #2b2b33, #55556a)",
          color: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: sans,
          fontWeight: 700,
          fontSize: size * 0.4,
        }}
      >
        {letter}
      </div>
    </div>
  );
}
