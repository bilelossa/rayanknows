import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Copy } from "../copy";
import { clamp, CountUp, useKick, WhatsApp } from "../kit";
import { C, DROP2, sans } from "../theme";

// 8-12 s. The export drops in and fills the zone while the counter races to 61,685; then the
// stat cards (the site's story slides, rebuilt) slam in on the beats and Rayan cracks up.

const START = 240;
const CARDS = [
  { bg: C.purple, ink: C.purpleInk, at: 300, x: 70, y: 600, r: -4 },
  { bg: C.peach, ink: C.peachInk, at: 315, x: 550, y: 640, r: 3 },
  { bg: C.mint, ink: C.mintInk, at: 330, x: 70, y: 960, r: 2.5 },
  { bg: C.butter, ink: C.butterInk, at: 345, x: 550, y: 1000, r: -3 },
];

export function Read({ t, locale }: { t: Copy; locale: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(START, DROP2);
  const enter = interpolate(frame, [START - 12, START + 2], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const drop = interpolate(frame, [START + 2, START + 18], [0, 1], { ...clamp, easing: Easing.bezier(0.3, 1.4, 0.5, 1) });
  const absorbed = interpolate(frame, [START + 18, START + 26], [0, 1], clamp);
  const fill = interpolate(frame, [START + 20, START + 58], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const lift = spring({ frame: frame - 296, fps, config: { damping: 16 } });
  const roll = interpolate(frame, [330, DROP2], [0, 1], clamp);
  const page = interpolate(frame, [DROP2 - 9, DROP2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  return (
    <AbsoluteFill style={{ background: C.cream, overflow: "hidden", transform: `translateX(${enter * 1300}px)`, filter: `blur(${enter * 26}px)` }}>
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(rgba(0,0,0,0.07) 2.2px, transparent 2.4px)",
          backgroundSize: "44px 44px",
          backgroundPosition: `0 ${-frame * 0.8}px`,
        }}
      />

      {/* Drop zone + counter, which lifts up when the cards arrive */}
      <div
        style={{
          position: "absolute",
          left: 70,
          right: 70,
          top: interpolate(lift, [0, 1], [380, 150]),
          height: interpolate(lift, [0, 1], [640, 380]),
          borderRadius: 56,
          border: `5px ${absorbed > 0.5 ? "solid" : "dashed"} ${absorbed > 0.5 ? C.blue : "#c9d6ea"}`,
          background: "#f2f6fc",
          overflow: "hidden",
          transform: `scale(${1 + kick * 0.012 + roll * 0.04 * Math.sin(frame * 2)})`,
        }}
      >
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${fill * 100}%`, background: "linear-gradient(#dbe8fd, #c7dbfb)" }}>
          <svg viewBox="0 0 400 20" preserveAspectRatio="none" style={{ position: "absolute", top: -22, left: -((frame * 9) % 470), width: 2400, height: 26 }}>
            <path d="M0 10 Q 25 0 50 10 T 100 10 T 150 10 T 200 10 T 250 10 T 300 10 T 350 10 T 400 10 V20 H0 Z" fill="#dbe8fd" />
          </svg>
        </div>
        {/* Scanner */}
        {fill > 0 && (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${50 + 45 * Math.sin(frame / 7)}%`,
              height: 4,
              background: C.blue,
              boxShadow: "0 0 40px 12px rgba(79,143,247,0.45)",
              opacity: 0.8 * (1 - lift),
            }}
          />
        )}
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: absorbed }}>
          <CountUp to={61685} from={START + 22} length={50} locale={locale} style={{ fontFamily: sans, fontWeight: 900, fontSize: interpolate(lift, [0, 1], [190, 150]), color: "#1d3f7a", letterSpacing: -5 }} />
          <div style={{ fontFamily: sans, fontSize: 52, fontWeight: 600, color: "#5577a8", marginTop: 6 }}>{t.messagesRead}</div>
        </div>
      </div>

      {/* The export file falling in */}
      <div
        style={{
          position: "absolute",
          left: 540 - 300,
          top: interpolate(drop, [0, 1], [-300, 600]),
          width: 600,
          display: "flex",
          alignItems: "center",
          gap: 28,
          padding: "30px 36px",
          borderRadius: 40,
          background: "#fff",
          boxShadow: "0 40px 80px -30px rgba(0,0,0,0.45)",
          transform: `rotate(${interpolate(drop, [0, 1], [-12, 0])}deg) scale(${1 - absorbed * 0.6})`,
          opacity: 1 - absorbed,
          fontFamily: sans,
        }}
      >
        <WhatsApp size={110} />
        <div>
          <div style={{ fontSize: 52, fontWeight: 700 }}>{t.other}.txt</div>
          <div style={{ fontSize: 34, color: C.muted }}>{t.fileKind}</div>
        </div>
      </div>

      {/* Stat cards */}
      {CARDS.map((c, i) => {
        const s = spring({ frame: frame - c.at, fps, config: { damping: 10, stiffness: 200, mass: 0.7 } });
        const stat = t.stats[i];
        const jitter = roll * 6 * Math.sin(frame * 3 + i);
        return frame >= c.at ? (
          <div
            key={i}
            style={{
              position: "absolute",
              left: c.x,
              top: c.y,
              width: 460,
              minHeight: 320,
              padding: "34px 36px",
              borderRadius: 52,
              background: c.bg,
              color: c.ink,
              fontFamily: sans,
              boxShadow: "0 30px 60px -28px rgba(0,0,0,0.35)",
              transform: `scale(${interpolate(s, [0, 1], [0.4, 1]) * (1 + kick * 0.02)}) rotate(${interpolate(s, [0, 1], [c.r * 4, c.r]) + jitter}deg)`,
            }}
          >
            <div style={{ fontSize: 34, fontWeight: 700 }}>{stat.label}</div>
            <div style={{ marginTop: 14, display: "flex", alignItems: "baseline", gap: 6 }}>
              <CountUp to={stat.value} from={c.at} length={18} locale={locale} style={{ fontSize: 118, fontWeight: 900, letterSpacing: -4, lineHeight: 1 }} />
              <span style={{ fontSize: 46, fontWeight: 800 }}>{stat.suffix}</span>
            </div>
            <div style={{ marginTop: 12, fontSize: 30, opacity: 0.75 }}>{stat.sub}</div>
          </div>
        ) : null;
      })}

      {/* Rayan laughing at the stats */}
      <Sequence from={312} layout="none">
        <div
          style={{
            position: "absolute",
            left: 220,
            top: 1240,
            width: 640,
            height: 1134,
            transform: `translateY(${interpolate(spring({ frame: frame - 312, fps, config: { damping: 13 } }), [0, 1], [600, 0])}px)`,
          }}
        >
          <OffthreadVideo src={staticFile("rayan/laugh.webm")} transparent muted style={{ width: 640, height: 1134 }} />
        </div>
      </Sequence>

      {/* A white page zooms in: the report is coming */}
      {page > 0 && (
        <div
          style={{
            position: "absolute",
            left: 540 - 430,
            top: 960 - 600,
            width: 860,
            height: 1200,
            borderRadius: 40,
            background: "#fff",
            transform: `scale(${interpolate(page, [0, 1], [0.05, 2.6])}) rotate(${(1 - page) * 20}deg)`,
            boxShadow: "0 0 0 2000px rgba(255,255,255," + page * 0.6 + ")",
          }}
        />
      )}
    </AbsoluteFill>
  );
}
