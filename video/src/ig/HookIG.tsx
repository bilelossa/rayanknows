import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, Slam, useKick } from "../kit";
import { BEAT, C, DROP1, sans } from "../theme";
import { IG_LINEAR, type IgCopy } from "./copy";
import { DmBubble, StoryAvatar } from "./ui";

// 0-4 s. An Instagram DM thread, message by message on the beat, a "Seen" under the last one;
// then the screen sinks into the dark and the question slams in, the last word in Instagram colours.

const GAP = 175;

export function HookIG({ t }: { t: IgCopy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(0, 60, 30);
  const pushed = t.dms.reduce((acc, _, i) => acc + spring({ frame: frame - i * BEAT, fps, config: { damping: 16, stiffness: 160 } }), 0);
  const dark = interpolate(frame, [62, 108], [0, 1], clamp);
  const depth = interpolate(frame, [58, 100], [0, 1], clamp);
  const exit = interpolate(frame, [DROP1 - 8, DROP1], [0, 1], clamp);
  const seen = spring({ frame: frame - 52, fps, config: { damping: 18 } });

  return (
    <AbsoluteFill style={{ background: "#fff", overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% 45%, #1d1a26, ${C.ink})`, opacity: dark }} />

      <AbsoluteFill
        style={{
          transform: `scale(${(1 + frame * 0.001) * (1 - depth * 0.3) * (1 + kick * 0.012)}) translateY(${-depth * 120}px)`,
          filter: `blur(${depth * 14}px)`,
          opacity: 1 - depth * 0.7,
        }}
      >
        {/* DM header */}
        <div style={{ position: "absolute", top: 120, left: 60, right: 60, display: "flex", alignItems: "center", gap: 28, fontFamily: sans }}>
          <span style={{ fontSize: 60, color: C.ink }}>‹</span>
          <StoryAvatar size={104} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 44, fontWeight: 700 }}>{t.handle}</div>
            <div style={{ fontSize: 30, color: C.muted }}>{t.active}</div>
          </div>
          {["📞", "🎥"].map((i) => (
            <span key={i} style={{ fontSize: 50 }}>
              {i}
            </span>
          ))}
        </div>
        <div style={{ position: "absolute", top: 290, left: 0, right: 0, height: 2, background: "#efefef" }} />

        {/* Messages */}
        <div style={{ position: "absolute", left: 60, right: 60, top: 1170 }}>
          {t.dms.map((m, i) => {
            const s = spring({ frame: frame - i * BEAT, fps, config: { damping: 11, stiffness: 210, mass: 0.7 } });
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: (i - pushed + 1) * GAP,
                  left: m.me ? undefined : 0,
                  right: m.me ? 0 : undefined,
                  opacity: frame >= i * BEAT ? 1 : 0,
                  transformOrigin: m.me ? "right bottom" : "left bottom",
                  transform: `scale(${interpolate(s, [0, 1], [0.3, 1])})`,
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 16,
                }}
              >
                {!m.me && <StoryAvatar size={64} />}
                <DmBubble me={m.me} text={m.text} scale={1.1} />
              </div>
            );
          })}
          <div
            style={{
              position: "absolute",
              right: 8,
              top: (t.dms.length - pushed) * GAP + 128,
              fontFamily: sans,
              fontSize: 30,
              color: C.muted,
              opacity: seen,
              transform: `translateY(${(1 - seen) * 14}px)`,
            }}
          >
            {t.seen}
          </div>
        </div>
      </AbsoluteFill>

      {/* The question */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `scale(${1 + exit * 2.4})`, opacity: 1 - exit }}>
        <Slam
          words={t.headline}
          at={[60, 78, 96]}
          style={{ flexDirection: "column", alignItems: "center", fontFamily: sans, color: "#fff", textAlign: "center", padding: "0 50px" }}
          wordStyle={(i) =>
            i === 1
              ? {
                  fontSize: Math.min(180, 1500 / t.headline[1].length),
                  fontWeight: 900,
                  letterSpacing: -5,
                  lineHeight: 1.05,
                  backgroundImage: IG_LINEAR,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                  filter: "drop-shadow(0 0 40px rgba(214,41,118,0.5))",
                }
              : { fontSize: i === 0 ? 100 : 92, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1.1 }
          }
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
