import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Copy } from "../copy";
import { Bubble, clamp, Slam, useKick } from "../kit";
import { BEAT, C, DROP1, sans } from "../theme";

// 0-4 s. A late-night chat pops message by message (one per beat, with the dings), then the
// question slams in word by word while the background sinks into the dark and the riser climbs.

const BUBBLE_GAP = 190;

export function Hook({ t }: { t: Copy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(0, 60, 30);

  // Chat stack: each new bubble pushes the previous ones up
  const pushed = t.hook.reduce((acc, _, i) => acc + spring({ frame: frame - i * BEAT, fps, config: { damping: 16, stiffness: 160 } }), 0);
  const dark = interpolate(frame, [62, 112], [0, 1], clamp);
  const chatDepth = interpolate(frame, [58, 100], [0, 1], clamp);
  const exit = interpolate(frame, [DROP1 - 8, DROP1], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ background: C.cream, overflow: "hidden" }}>
      {/* Night falls during the riser */}
      <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 50% 45%, #1d1d22, ${C.ink})`, opacity: dark }} />

      {/* Dot grid, slowly drifting */}
      <AbsoluteFill
        style={{
          backgroundImage: `radial-gradient(${dark > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)"} 2.2px, transparent 2.4px)`,
          backgroundSize: "44px 44px",
          backgroundPosition: `0 ${-frame * 0.6}px`,
          opacity: 1 - exit,
        }}
      />

      {/* The chat */}
      <AbsoluteFill
        style={{
          transform: `scale(${(1 + frame * 0.0012) * (1 - chatDepth * 0.28) * (1 + kick * 0.012)}) translateY(${-chatDepth * 120}px)`,
          filter: `blur(${chatDepth * 14}px)`,
          opacity: 1 - chatDepth * 0.65,
        }}
      >
        <div style={{ position: "absolute", left: 70, right: 70, top: 1180 }}>
          {t.hook.map((m, i) => {
            const s = spring({ frame: frame - i * BEAT, fps, config: { damping: 11, stiffness: 210, mass: 0.7 } });
            const y = (i - pushed + 1) * BUBBLE_GAP;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: y,
                  left: m.me ? undefined : 0,
                  right: m.me ? 0 : undefined,
                  opacity: frame >= i * BEAT ? 1 : 0,
                  transformOrigin: m.me ? "right bottom" : "left bottom",
                  transform: `scale(${interpolate(s, [0, 1], [0.3, 1])}) rotate(${interpolate(s, [0, 1], [m.me ? 8 : -8, 0])}deg)`,
                }}
              >
                <Bubble me={m.me} name={m.me ? undefined : t.other} text={m.text} scale={1.15} />
                <div style={{ fontFamily: sans, fontSize: 26, color: C.muted, marginTop: 10, textAlign: m.me ? "right" : "left", opacity: s }}>
                  01:0{4 + i}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* The question */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", transform: `scale(${1 + exit * 2.4})`, opacity: 1 - exit }}>
        <Slam
          words={t.headline}
          at={[60, 75, 90, 105]}
          style={{ flexDirection: "column", alignItems: "center", fontFamily: sans, color: "#fff", textAlign: "center", padding: "0 60px" }}
          wordStyle={(i) =>
            i === 2
              ? { fontSize: Math.min(210, 1350 / t.headline[2].length), fontWeight: 900, letterSpacing: -6, color: C.accent, lineHeight: 1, textShadow: "0 0 60px rgba(255,90,31,0.55)" }
              : { fontSize: i === 0 ? 92 : 120, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1.08 }
          }
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
