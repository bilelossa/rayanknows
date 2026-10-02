import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, CountUp, Typed, useKick } from "../kit";
import { C, DROP2, FINAL, sans, serif } from "../theme";
import { IG_LINEAR, type IgCopy } from "./copy";
import { DmBubble, InstagramLogo } from "./ui";

// 12-18 s (drop 2). An Instagram report writes itself: typed title, Instagram-only stats
// (voice notes, story replies, reels), a quoted DM, a highlighted line. Rayan points at it.

export function ReportIG({ t, locale }: { t: IgCopy; locale: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(DROP2, FINAL);
  const slam = spring({ frame: frame - DROP2, fps, config: { damping: 12, stiffness: 150, mass: 0.9 } });
  const scroll = interpolate(frame, [472, 504], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const marker = interpolate(frame, [458, 474], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const exit = interpolate(frame, [FINAL - 10, FINAL], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const rise = (at: number) => {
    const s = spring({ frame: frame - at, fps, config: { damping: 15, stiffness: 170 } });
    return { opacity: s, transform: `translateY(${(1 - s) * 50}px)` };
  };

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(80% 60% at 70% 15%, #fbe1f0, #faf7f2 70%)",
        overflow: "hidden",
        transform: `scale(${1 + exit * 0.6})`,
        filter: `blur(${exit * 24}px)`,
        opacity: 1 - exit * 0.4,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 140,
          top: 150,
          width: 880,
          height: 1430,
          borderRadius: 48,
          background: C.paper,
          overflow: "hidden",
          boxShadow: "0 60px 120px -40px rgba(120,20,90,0.4), 0 0 0 1px rgba(0,0,0,0.04)",
          transform: `perspective(1800px) rotateX(${(1 - slam) * 28}deg) rotateZ(${(1 - slam) * -6 + 1.5}deg) scale(${interpolate(slam, [0, 1], [1.35, 1]) * (1 + kick * 0.008)})`,
          transformOrigin: "50% 30%",
        }}
      >
        <div style={{ padding: "70px 70px", transform: `translateY(${-scroll * 620}px)` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, ...rise(DROP2 + 6) }}>
            <InstagramLogo size={40} />
            <span style={{ fontFamily: sans, fontSize: 28, fontWeight: 700, letterSpacing: 7, color: C.accent }}>{t.kicker}</span>
          </div>
          <div style={{ fontFamily: serif, fontSize: 98, lineHeight: 1.02, marginTop: 22, minHeight: 200, color: C.ink }}>
            <Typed text={t.title} from={DROP2 + 12} speed={0.9} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 26, padding: 22, borderRadius: 30, background: "#f6f6f6", ...rise(DROP2 + 32) }}>
            <Img src={staticFile("rayan/avatar.webp")} style={{ width: 76, height: 76, borderRadius: "50%" }} />
            <div style={{ fontFamily: sans }}>
              <div style={{ fontSize: 32, fontWeight: 700 }}>Rayan</div>
              <div style={{ fontSize: 26, color: C.muted }}>★★★★★</div>
            </div>
          </div>

          {/* Instagram-only stats */}
          <div style={{ display: "flex", gap: 16, marginTop: 30 }}>
            {t.stats.map((s, i) => {
              const at = DROP2 + 40 + i * 8;
              const p = spring({ frame: frame - at, fps, config: { damping: 9, stiffness: 220, mass: 0.6 } });
              return (
                <div
                  key={s.label}
                  style={{
                    flex: 1,
                    padding: "22px 20px",
                    borderRadius: 30,
                    background: i === 1 ? IG_LINEAR : "#f3effa",
                    color: i === 1 ? "#fff" : C.ink,
                    fontFamily: sans,
                    transform: `scale(${p}) rotate(${(1 - p) * (i - 1) * 12}deg)`,
                  }}
                >
                  <div style={{ fontSize: 58, fontWeight: 900, letterSpacing: -2, lineHeight: 1 }}>
                    <CountUp to={s.value} from={at} length={20} locale={locale} />
                    {"suffix" in s ? s.suffix : ""}
                  </div>
                  <div style={{ fontSize: 24, marginTop: 8, opacity: 0.85 }}>{s.label}</div>
                </div>
              );
            })}
          </div>

          <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 40, paddingTop: 34, ...rise(DROP2 + 70) }}>
            <div style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, letterSpacing: 7, color: C.accent }}>{t.chapter} 1</div>
            <div style={{ fontFamily: serif, fontSize: 64, lineHeight: 1.05, marginTop: 10 }}>{t.chapters[0]}</div>
          </div>

          <div style={{ marginTop: 24, display: "flex", alignItems: "flex-end", gap: 12, ...rise(448) }}>
            <div style={{ transform: `scale(${interpolate(spring({ frame: frame - 450, fps, config: { damping: 9, stiffness: 240 } }), [0, 1], [0.5, 1])})`, transformOrigin: "left center" }}>
              <DmBubble me={false} text={t.quote} scale={0.85} />
            </div>
          </div>

          <div style={{ marginTop: 30, fontFamily: serif, fontStyle: "italic", fontSize: 56, lineHeight: 1.25, ...rise(454) }}>
            <span
              style={{
                backgroundImage: "linear-gradient(transparent 55%, rgba(214,41,118,0.28) 55%)",
                backgroundSize: `${marker * 100}% 100%`,
                backgroundRepeat: "no-repeat",
              }}
            >
              {t.highlight}
            </span>
          </div>

          <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 50, paddingTop: 34, ...rise(486) }}>
            <div style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, letterSpacing: 7, color: C.accent }}>{t.chapter} 2</div>
            <div style={{ fontFamily: serif, fontSize: 64, lineHeight: 1.05, marginTop: 10 }}>{t.chapters[1]}</div>
            <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 16 }}>
              {[96, 100, 82, 64].map((w, i) => (
                <div
                  key={i}
                  style={{ height: 18, borderRadius: 9, background: "#ececef", width: `${w}%`, transformOrigin: "left", transform: `scaleX(${interpolate(frame, [494 + i * 3, 504 + i * 3], [0, 1], clamp)})` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Floating actions */}
      {[
        { label: "⤓ PDF", at: 500, x: 700, y: 80, dark: true },
        { label: "⇪", at: 510, x: 900, y: 1610, dark: false },
      ].map((b) => {
        const s = spring({ frame: frame - b.at, fps, config: { damping: 9, stiffness: 220, mass: 0.6 } });
        return frame >= b.at ? (
          <div
            key={b.label}
            style={{
              position: "absolute",
              left: b.x,
              top: b.y,
              padding: "22px 36px",
              borderRadius: 999,
              background: b.dark ? C.ink : "#fff",
              color: b.dark ? "#fff" : C.ink,
              fontFamily: sans,
              fontSize: 38,
              fontWeight: 700,
              boxShadow: "0 24px 50px -18px rgba(0,0,0,0.45)",
              transform: `scale(${s * (1 + kick * 0.05)}) rotate(${(1 - s) * 30}deg)`,
            }}
          >
            {b.label}
          </div>
        ) : null;
      })}

      {/* Rayan pointing at the report */}
      <Sequence from={DROP2 + 6} layout="none">
        <div
          style={{
            position: "absolute",
            left: -210,
            top: 1080,
            width: 700,
            height: 1241,
            transform: `translateX(${interpolate(spring({ frame: frame - (DROP2 + 6), fps, config: { damping: 14 } }), [0, 1], [-500, 0])}px)`,
          }}
        >
          <OffthreadVideo src={staticFile("rayan/point.webm")} transparent muted style={{ width: 700, height: 1241 }} />
        </div>
      </Sequence>
    </AbsoluteFill>
  );
}
