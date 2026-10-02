import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Copy } from "../copy";
import { Bubble, clamp, Slam, useKick, WhatsApp } from "../kit";
import { BEAT, C, DROP1, serif } from "../theme";

// 4-8 s (drop 1). Rayan pops up on an orange stage that pulses with the kick. Chat-type bubbles
// burst from behind his head on the beats, and messages shoot out of his phone toward us.

const HEAD = { x: 540, y: 860 };
const PHONE = { x: 735, y: 1500 };

const ORBIT = [
  { emoji: "💔", bg: "#ffe1e6", angle: -165, r: 420 },
  { emoji: "😂", bg: "#fff1c2", angle: -15, r: 430 },
  { wa: true, bg: "#25D366", angle: -140, r: 470 },
  { emoji: "🏠", bg: "#e9e2ff", angle: -40, r: 470 },
  { emoji: "👀", bg: "#dff3ff", angle: 190, r: 400 },
  { emoji: "🔥", bg: "#ffe0cc", angle: 10, r: 380 },
];

export function Meet({ t }: { t: Copy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(DROP1, DROP1 + 120);
  const enter = spring({ frame: frame - DROP1, fps, config: { damping: 13, stiffness: 120, mass: 0.9 } });
  const exit = interpolate(frame, [225, 240], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  return (
    <AbsoluteFill
      style={{
        background: C.accent,
        overflow: "hidden",
        transform: `translateX(${-exit * 1300}px)`,
        filter: `blur(${exit * 30}px)`,
      }}
    >
      {/* Light from above + rings pumping on the kick */}
      <AbsoluteFill style={{ background: "radial-gradient(70% 45% at 50% 30%, #ff8a4f 0%, transparent 70%)" }} />
      {[0, 1, 2, 3].map((i) => {
        const age = ((frame - DROP1) % (BEAT * 2)) / (BEAT * 2);
        const s = 0.6 + ((i + age) / 4) * 2.2;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: HEAD.x - 400,
              top: HEAD.y - 400,
              width: 800,
              height: 800,
              borderRadius: "50%",
              border: "3px solid rgba(255,255,255,0.35)",
              transform: `scale(${s})`,
              opacity: (1 - (i + age) / 4) * 0.8,
            }}
          />
        );
      })}

      {/* Name + tagline */}
      <div style={{ position: "absolute", top: 120, width: "100%", textAlign: "center" }}>
        <div
          style={{
            fontFamily: serif,
            fontSize: 210,
            color: "#fff",
            lineHeight: 1,
            letterSpacing: -4,
            clipPath: `inset(${(1 - spring({ frame: frame - (DROP1 + 6), fps, config: { damping: 20 } })) * 100}% 0 0 0)`,
            transform: `scale(${1 + kick * 0.025})`,
          }}
        >
          {t.name}
        </div>
        <Slam
          words={t.tagline}
          at={[DROP1 + 30, DROP1 + 45, DROP1 + 60]}
          style={{ marginTop: 18, fontFamily: serif, fontSize: 74, color: "#fff", fontStyle: "italic" }}
          wordStyle={(i) => (i === 2 ? { color: C.ink } : {})}
        />
      </div>

      {/* Orbiting chat-type bubbles, behind him */}
      {ORBIT.map((o, i) => {
        const at = DROP1 + 10 + i * 8;
        const s = spring({ frame: frame - at, fps, config: { damping: 9, stiffness: 160, mass: 0.6 } });
        const a = ((o.angle + (frame - DROP1) * 0.25) * Math.PI) / 180;
        const r = o.r * interpolate(s, [0, 1], [0.2, 1]);
        const bob = Math.sin((frame + i * 13) / 9) * 10;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: HEAD.x + Math.cos(a) * r - 70,
              top: HEAD.y + Math.sin(a) * r * 0.62 - 70 + bob,
              width: 140,
              height: 140,
              borderRadius: "50%",
              background: o.bg,
              border: "6px solid #fff",
              boxShadow: "0 20px 40px -12px rgba(0,0,0,0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 66,
              transform: `scale(${s * (1 + kick * 0.06)})`,
              overflow: "hidden",
            }}
          >
            {"wa" in o ? <WhatsApp size={140} /> : o.emoji}
          </div>
        );
      })}

      {/* Rayan */}
      <Sequence from={DROP1} layout="none">
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 300,
            width: 1080,
            height: 1914,
            transform: `translateY(${interpolate(enter, [0, 1], [700, 0])}px) scale(${interpolate(enter, [0, 1], [0.85, 1])})`,
            transformOrigin: "50% 100%",
          }}
        >
          <OffthreadVideo src={staticFile("rayan/surprise.webm")} transparent muted style={{ width: 1080, height: 1914 }} />
        </div>
      </Sequence>

      {/* Messages shooting out of his phone */}
      {t.hook.slice(0, 3).map((m, i) => {
        const at = DROP1 + 60 + i * BEAT;
        const p = interpolate(frame, [at, at + 22], [0, 1], { ...clamp, easing: Easing.bezier(0.15, 0.9, 0.25, 1) });
        const targets = [
          { x: 50, y: 1160, r: -6 },
          { x: 520, y: 1580, r: 5 },
          { x: 40, y: 1700, r: -3 },
        ];
        const tg = targets[i];
        const x = interpolate(p, [0, 1], [PHONE.x - 100, tg.x]);
        const y = interpolate(p, [0, 1], [PHONE.y, tg.y]) - Math.sin(p * Math.PI) * 220;
        return frame >= at ? (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: `scale(${interpolate(p, [0, 1], [0.1, 1])}) rotate(${tg.r * p}deg)`,
              transformOrigin: "left top",
            }}
          >
            <Bubble me={m.me} name={m.me ? undefined : t.other} text={m.text} scale={0.95} />
          </div>
        ) : null;
      })}
    </AbsoluteFill>
  );
}
