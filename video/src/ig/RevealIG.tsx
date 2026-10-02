import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, Slam, useKick, WhatsApp } from "../kit";
import { BEAT, C, DROP1, sans, serif } from "../theme";
import { IG_GRADIENT, IG_LINEAR, type IgCopy } from "./copy";
import { DmBubble, InstagramLogo } from "./ui";

// 4-8 s (drop 1). Instagram-gradient stage pumping with the kick, a NEW sticker slapped on,
// and Rayan turning his phone to us: the Instagram logo and DMs burst out of his screen.

const PHONE = { x: 243, y: 1362 };
const HEAD = { x: 600, y: 840 };
/** Rayan turns the phone to the camera ~1.5 s into the clip */
const SHOW = DROP1 + 46;

const ORBIT = [
  { emoji: "❤️‍🔥", angle: -172, r: 440 },
  { emoji: "📸", angle: -8, r: 430 },
  { wa: true, angle: -150, r: 470 },
  { emoji: "👀", angle: -32, r: 470 },
  { emoji: "💬", angle: 12, r: 420 },
];

export function RevealIG({ t }: { t: IgCopy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(DROP1, DROP1 + 120);
  const enter = spring({ frame: frame - DROP1, fps, config: { damping: 13, stiffness: 120, mass: 0.9 } });
  const badge = spring({ frame: frame - (DROP1 + 2), fps, config: { damping: 8, stiffness: 220, mass: 0.7 } });
  const exit = interpolate(frame, [225, 240], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const logo = interpolate(frame, [SHOW, SHOW + 20], [0, 1], { ...clamp, easing: Easing.bezier(0.2, 0.9, 0.3, 1.2) });

  return (
    <AbsoluteFill style={{ background: IG_GRADIENT, overflow: "hidden", transform: `translateX(${-exit * 1300}px)`, filter: `blur(${exit * 30}px)` }}>
      <AbsoluteFill style={{ background: "radial-gradient(60% 40% at 50% 28%, rgba(255,255,255,0.28), transparent 70%)" }} />
      {[0, 1, 2, 3].map((i) => {
        const age = ((frame - DROP1) % (BEAT * 2)) / (BEAT * 2);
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
              transform: `scale(${0.6 + ((i + age) / 4) * 2.2})`,
              opacity: (1 - (i + age) / 4) * 0.8,
            }}
          />
        );
      })}

      {/* NEW sticker */}
      <div
        style={{
          position: "absolute",
          top: 96,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          transform: `scale(${badge * (1 + kick * 0.05)}) rotate(${(1 - badge) * -40 - 6}deg)`,
        }}
      >
        <div
          style={{
            padding: "16px 44px",
            borderRadius: 999,
            background: "#fff",
            fontFamily: sans,
            fontWeight: 900,
            fontSize: 64,
            letterSpacing: 6,
            boxShadow: "0 24px 50px -16px rgba(0,0,0,0.45)",
          }}
        >
          <span style={{ backgroundImage: IG_LINEAR, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>✦ {t.badge}</span>
        </div>
      </div>

      {/* Headline */}
      <div style={{ position: "absolute", top: 250, width: "100%" }}>
        <Slam
          words={t.reveal}
          at={[DROP1 + 12, DROP1 + 27, DROP1 + 42]}
          style={{ flexDirection: "column", alignItems: "center", fontFamily: serif, color: "#fff", lineHeight: 1.02 }}
          wordStyle={(i) => ({ fontSize: i === 2 ? 118 : 104, fontStyle: i === 2 ? "italic" : "normal", textShadow: "0 6px 30px rgba(0,0,0,0.25)" })}
        />
      </div>

      {/* Orbit, behind him */}
      {ORBIT.map((o, i) => {
        const s = spring({ frame: frame - (DROP1 + 20 + i * 8), fps, config: { damping: 9, stiffness: 160, mass: 0.6 } });
        const a = ((o.angle + (frame - DROP1) * 0.25) * Math.PI) / 180;
        const r = o.r * interpolate(s, [0, 1], [0.2, 1]);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: HEAD.x + Math.cos(a) * r - 66,
              top: HEAD.y + Math.sin(a) * r * 0.5 - 66 + Math.sin((frame + i * 13) / 9) * 10,
              width: 132,
              height: 132,
              borderRadius: "50%",
              background: "#fff",
              border: "6px solid rgba(255,255,255,0.9)",
              boxShadow: "0 20px 40px -12px rgba(0,0,0,0.35)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 62,
              transform: `scale(${s * (1 + kick * 0.06)})`,
              overflow: "hidden",
            }}
          >
            {"wa" in o ? <WhatsApp size={132} /> : o.emoji}
          </div>
        );
      })}

      {/* Rayan shows us his phone */}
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
          <OffthreadVideo src={staticFile("rayan/show.webm")} transparent muted style={{ width: 1080, height: 1914 }} />
        </div>
      </Sequence>

      {/* The Instagram logo bursts out of his screen, then the DMs */}
      {frame >= SHOW && (
        <>
          <div
            style={{
              position: "absolute",
              left: interpolate(logo, [0, 1], [PHONE.x, 120]) - 110,
              top: interpolate(logo, [0, 1], [PHONE.y, 1010]) - 110 - Math.sin(logo * Math.PI) * 120,
              transform: `scale(${interpolate(logo, [0, 1], [0.2, 1]) * (1 + kick * 0.05)}) rotate(${(1 - logo) * -30 - 8}deg)`,
              filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.35))",
            }}
          >
            <InstagramLogo size={220} />
          </div>
          {t.dms.slice(0, 3).map((m, i) => {
            const at = SHOW + 12 + i * BEAT;
            const p = interpolate(frame, [at, at + 20], [0, 1], { ...clamp, easing: Easing.bezier(0.15, 0.9, 0.25, 1) });
            const target = [
              { x: 430, y: 1290, r: 4 },
              { x: 520, y: 1480, r: -3 },
              { x: 400, y: 1660, r: 3 },
            ][i];
            return frame >= at ? (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: interpolate(p, [0, 1], [PHONE.x, target.x]),
                  top: interpolate(p, [0, 1], [PHONE.y, target.y]) - Math.sin(p * Math.PI) * 180,
                  transform: `scale(${interpolate(p, [0, 1], [0.1, 1])}) rotate(${target.r * p}deg)`,
                  transformOrigin: "left top",
                }}
              >
                <DmBubble me={m.me} text={m.text} scale={0.85} />
              </div>
            ) : null;
          })}
        </>
      )}
      <div style={{ position: "absolute", inset: 0, background: C.ink, opacity: 0, pointerEvents: "none" }} />
    </AbsoluteFill>
  );
}
