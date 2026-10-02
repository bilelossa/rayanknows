import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Bubble, clamp, Slam, useKick, WhatsApp } from "../kit";
import { BEAT, C, DROP1, sans, serif } from "../theme";
import { IG_GRADIENT, IG_LINEAR } from "../ig/copy";
import { DmBubble, InstagramLogo } from "../ig/ui";
import type { MixCopy } from "./copy";

// 4-8 s. Drop 1 on Rayan's orange stage: "Rayan reads your WhatsApp chats", WhatsApp bubbles fly out
// of his phone. At 6 s (its own hit in the music) an Instagram-gradient wipe bursts from the phone:
// NEW sticker, the Instagram logo and DMs come out, "And now, your Insta DMs".

const PHONE = { x: 243, y: 1362 };
const HEAD = { x: 600, y: 840 };
const NEW_AT = 180;

export function RevealMix({ t }: { t: MixCopy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(DROP1, DROP1 + 120);
  const enter = spring({ frame: frame - DROP1, fps, config: { damping: 13, stiffness: 120, mass: 0.9 } });
  const exit = interpolate(frame, [225, 240], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const wipe = interpolate(frame, [NEW_AT - 2, NEW_AT + 12], [0, 1], { ...clamp, easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const badge = spring({ frame: frame - NEW_AT, fps, config: { damping: 8, stiffness: 220, mass: 0.7 } });
  const logo = interpolate(frame, [NEW_AT + 2, NEW_AT + 20], [0, 1], { ...clamp, easing: Easing.bezier(0.2, 0.9, 0.3, 1.2) });
  const waOut = interpolate(frame, [NEW_AT - 6, NEW_AT + 2], [1, 0], clamp);

  const rings = (color: string) =>
    [0, 1, 2, 3].map((i) => {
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
            border: `3px solid ${color}`,
            transform: `scale(${0.6 + ((i + age) / 4) * 2.2})`,
            opacity: (1 - (i + age) / 4) * 0.8,
          }}
        />
      );
    });

  return (
    <AbsoluteFill style={{ background: C.accent, overflow: "hidden", transform: `translateX(${-exit * 1300}px)`, filter: `blur(${exit * 30}px)` }}>
      <AbsoluteFill style={{ background: "radial-gradient(70% 45% at 50% 30%, #ff8a4f 0%, transparent 70%)" }} />
      {rings("rgba(255,255,255,0.35)")}

      {/* Instagram world, wiping in from the phone */}
      {wipe > 0 && (
        <AbsoluteFill style={{ background: IG_GRADIENT, clipPath: `circle(${wipe * 2300}px at ${PHONE.x}px ${PHONE.y}px)` }}>
          <AbsoluteFill style={{ background: "radial-gradient(60% 40% at 50% 28%, rgba(255,255,255,0.28), transparent 70%)" }} />
          {rings("rgba(255,255,255,0.4)")}
        </AbsoluteFill>
      )}

      {/* WhatsApp headline, then the Instagram one */}
      <div style={{ position: "absolute", top: 230, width: "100%", opacity: waOut, transform: `translateY(${(1 - waOut) * -60}px)` }}>
        <Slam
          words={t.waLine}
          at={[DROP1 + 6, DROP1 + 18, DROP1 + 30]}
          style={{ flexDirection: "column", alignItems: "center", fontFamily: serif, color: "#fff", lineHeight: 1.02 }}
          wordStyle={(i) => ({ fontSize: i === 1 ? 96 : 104, fontStyle: i === 2 ? "italic" : "normal" })}
        />
      </div>
      {frame >= NEW_AT && (
        <div style={{ position: "absolute", top: 250, width: "100%" }}>
          <Slam
            words={t.igLine}
            at={[NEW_AT + 6, NEW_AT + 18, NEW_AT + 30]}
            style={{ flexDirection: "column", alignItems: "center", fontFamily: serif, color: "#fff", lineHeight: 1.02 }}
            wordStyle={(i) => ({ fontSize: i === 2 ? 118 : 100, fontStyle: i === 2 ? "italic" : "normal", textShadow: "0 6px 30px rgba(0,0,0,0.25)" })}
          />
        </div>
      )}

      {/* NEW sticker */}
      {frame >= NEW_AT && (
        <div style={{ position: "absolute", top: 100, left: 0, right: 0, display: "flex", justifyContent: "center", transform: `scale(${badge * (1 + kick * 0.05)}) rotate(${(1 - badge) * -40 - 6}deg)` }}>
          <div style={{ padding: "16px 44px", borderRadius: 999, background: "#fff", fontFamily: sans, fontWeight: 900, fontSize: 64, letterSpacing: 6, boxShadow: "0 24px 50px -16px rgba(0,0,0,0.45)" }}>
            <span style={{ backgroundImage: IG_LINEAR, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>✦ {t.badge}</span>
          </div>
        </div>
      )}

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

      {/* Out of his phone: WhatsApp first, then Instagram */}
      {[
        { from: 160, me: false, text: t.wa[0].text, wa: true, target: { x: 420, y: 1180 } },
        { from: 168, me: true, text: t.wa[3].text, wa: true, target: { x: 400, y: 1520 } },
        { from: NEW_AT + 14, me: false, text: t.ig[0].text, wa: false, target: { x: 410, y: 1300 } },
        { from: NEW_AT + 14 + BEAT, me: true, text: t.ig[1].text, wa: false, target: { x: 470, y: 1510 } },
      ].map((b, i) => {
        const p = interpolate(frame, [b.from, b.from + 18], [0, 1], { ...clamp, easing: Easing.bezier(0.15, 0.9, 0.25, 1) });
        const gone = b.wa ? waOut : 1;
        return frame >= b.from && gone > 0 ? (
          <div
            key={i}
            style={{
              position: "absolute",
              left: interpolate(p, [0, 1], [PHONE.x, b.target.x]),
              top: interpolate(p, [0, 1], [PHONE.y, b.target.y]) - Math.sin(p * Math.PI) * 170,
              transform: `scale(${interpolate(p, [0, 1], [0.1, 1])}) rotate(${(i % 2 ? -3 : 3) * p}deg)`,
              transformOrigin: "left top",
              opacity: gone,
            }}
          >
            {b.wa ? <Bubble me={b.me} text={b.text} scale={0.8} /> : <DmBubble me={b.me} text={b.text} scale={0.8} />}
          </div>
        ) : null;
      })}

      {/* Logos bursting out of the phone */}
      {frame >= 160 && frame < NEW_AT + 4 && (
        <div style={{ position: "absolute", left: 60, top: 980, transform: `scale(${spring({ frame: frame - 160, fps, config: { damping: 9, stiffness: 220 } }) * waOut})` }}>
          <div style={{ borderRadius: 40, overflow: "hidden", boxShadow: "0 24px 40px rgba(0,0,0,0.3)" }}>
            <WhatsApp size={190} />
          </div>
        </div>
      )}
      {frame >= NEW_AT + 2 && (
        <div
          style={{
            position: "absolute",
            left: interpolate(logo, [0, 1], [PHONE.x, 150]) - 110,
            top: interpolate(logo, [0, 1], [PHONE.y, 1060]) - 110 - Math.sin(logo * Math.PI) * 120,
            transform: `scale(${interpolate(logo, [0, 1], [0.2, 1]) * (1 + kick * 0.05)}) rotate(${(1 - logo) * -30 - 8}deg)`,
            filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.35))",
          }}
        >
          <InstagramLogo size={220} />
        </div>
      )}
    </AbsoluteFill>
  );
}
