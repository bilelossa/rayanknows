import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { WhatsApp } from "../kit";
import { IG_LINEAR, type IgCopy } from "./copy";
import { InstagramLogo } from "./ui";
import { clamp } from "../kit";
import { C, FINAL, sans, serif } from "../theme";

// 18-20 s. Same end card as the first ad, plus WhatsApp + Instagram popping under the logo
// and an Instagram-coloured glow.

const CONFETTI = ["💬", "❤️", "😂", "💔", "🔥", "👀", "✨", "🏠", "💌", "🥹", "📍", "🙄"];

export function EndIG({ t }: { t: IgCopy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - FINAL;
  const glow = 0.75 + 0.25 * Math.exp(-local / 10);
  const word = "rayanknows";

  return (
    <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(65% 45% at 50% 62%, rgba(214,41,118,${0.5 * glow}), transparent 70%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(45% 30% at 30% 80%, rgba(250,126,30,${0.35 * glow}), transparent 70%)` }} />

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
            backgroundImage: IG_LINEAR,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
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

      {/* WhatsApp + Instagram */}
      <div style={{ position: "absolute", top: 470, width: "100%", display: "flex", justifyContent: "center", alignItems: "center", gap: 24 }}>
        {[0, 1].map((i) => {
          const s = spring({ frame: local - 14 - i * 6, fps, config: { damping: 8, stiffness: 240, mass: 0.6 } });
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 24, transform: `scale(${s}) rotate(${(1 - s) * (i ? 30 : -30)}deg)` }}>
              {i === 1 && <span style={{ fontFamily: sans, fontSize: 60, fontWeight: 800, color: "rgba(255,255,255,0.7)" }}>+</span>}
              <div style={{ borderRadius: 26, overflow: "hidden", boxShadow: "0 18px 40px -14px rgba(0,0,0,0.6)" }}>
                {i ? <InstagramLogo size={110} /> : <WhatsApp size={110} />}
              </div>
            </div>
          );
        })}
      </div>

      {/* Rayan: wink + finger-gun (clip trimmed so the finger-gun lands ~20 frames in) */}
      <Sequence from={FINAL} layout="none">
        <div
          style={{
            position: "absolute",
            left: 90,
            top: 600,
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
