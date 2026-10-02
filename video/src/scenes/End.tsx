import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Copy } from "../copy";
import { clamp } from "../kit";
import { C, FINAL, sans, serif } from "../theme";

// 18-20 s. End card on the final hit: confetti of chat bubbles, the logo drops letter by
// letter, Rayan winks and finger-guns at us, the CTA lands on the last ding (18.5 s).

const CONFETTI = ["💬", "❤️", "😂", "💔", "🔥", "👀", "✨", "🏠", "💌", "🥹", "📍", "🙄"];

export function End({ t }: { t: Copy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - FINAL;
  const glow = 0.75 + 0.25 * Math.exp(-local / 10);
  const word = "rayanknows";

  return (
    <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(65% 45% at 50% 62%, rgba(255,90,31,${0.55 * glow}), transparent 70%)` }} />

      {/* Confetti burst from the center on the hit */}
      {CONFETTI.map((e, i) => {
        const a = (i / CONFETTI.length) * Math.PI * 2 + 0.3;
        const p = interpolate(local, [0, 26], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
        const fall = Math.max(0, local - 12) ** 2 * 0.25;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 540 + Math.cos(a) * p * (420 + (i % 3) * 120) - 40,
              top: 980 + Math.sin(a) * p * (560 + (i % 4) * 90) + fall - 40,
              fontSize: 80,
              opacity: interpolate(local, [0, 3, 40, 55], [0, 1, 1, 0], clamp),
              transform: `rotate(${p * (i % 2 ? 160 : -160)}deg) scale(${0.6 + p * 0.6})`,
            }}
          >
            {e}
          </div>
        );
      })}

      {/* Logo */}
      <div style={{ position: "absolute", top: 150, width: "100%", display: "flex", justifyContent: "center", fontFamily: sans, fontWeight: 900, fontSize: 118, letterSpacing: -4, color: "#fff" }}>
        {[...word].map((ch, i) => {
          const s = spring({ frame: local - 3 - i * 1.6, fps, config: { damping: 10, stiffness: 260, mass: 0.6 } });
          return (
            <span key={i} style={{ display: "inline-block", transform: `translateY(${(1 - s) * -160}px) rotate(${(1 - s) * (i % 2 ? 25 : -25)}deg)`, opacity: Math.min(1, s * 2) }}>
              {ch}
            </span>
          );
        })}
        <span
          style={{
            display: "inline-block",
            color: C.accent,
            transform: `scale(${spring({ frame: local - 22, fps, config: { damping: 8, stiffness: 240 } })})`,
          }}
        >
          .com
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          top: 310,
          width: "100%",
          textAlign: "center",
          fontFamily: serif,
          fontSize: 66,
          lineHeight: 1.1,
          color: "rgba(255,255,255,0.85)",
          opacity: interpolate(local, [12, 22], [0, 1], clamp),
          transform: `translateY(${interpolate(local, [12, 22], [24, 0], clamp)}px)`,
        }}
      >
        {t.endLine[0]}
        <br />
        <span style={{ fontStyle: "italic", color: "#fff" }}>{t.endLine[1]}</span>
      </div>

      {/* Rayan: wink + finger-gun (clip trimmed so the finger-gun lands ~20 frames in) */}
      <Sequence from={FINAL} layout="none">
        <div
          style={{
            position: "absolute",
            left: 90,
            top: 520,
            width: 900,
            height: 1595,
            transform: `translateY(${interpolate(spring({ frame: local, fps, config: { damping: 13 } }), [0, 1], [500, 0])}px)`,
          }}
        >
          <OffthreadVideo src={staticFile("rayan/wink.webm")} transparent muted trimBefore={30} style={{ width: 900, height: 1595 }} />
        </div>
      </Sequence>

      {/* CTA on the last ding */}
      {local >= 15 && (
        <div style={{ position: "absolute", bottom: 150, width: "100%", display: "flex", justifyContent: "center" }}>
          <div
            style={{
              padding: "34px 64px",
              borderRadius: 999,
              background: "#fff",
              color: C.ink,
              fontFamily: sans,
              fontSize: 58,
              fontWeight: 800,
              boxShadow: "0 0 0 10px rgba(255,90,31,0.35), 0 30px 70px -20px rgba(255,90,31,0.8)",
              transform: `scale(${spring({ frame: local - 15, fps, config: { damping: 8, stiffness: 260, mass: 0.6 } }) * (1 + 0.04 * Math.sin(local / 3))})`,
            }}
          >
            {t.cta}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
}
