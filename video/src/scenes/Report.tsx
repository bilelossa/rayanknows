import { AbsoluteFill, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Copy } from "../copy";
import { Bubble, clamp, Typed, useKick } from "../kit";
import { C, DROP2, FINAL, sans, serif } from "../theme";

// 12-18 s (drop 2). The report slams in and writes itself: kicker, typed title, chapter, a quoted
// message, a highlighted line, then it scrolls to the verdict. Rayan points at it from below.

export function Report({ t }: { t: Copy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(DROP2, FINAL);
  const slam = spring({ frame: frame - DROP2, fps, config: { damping: 12, stiffness: 150, mass: 0.9 } });
  const scroll = interpolate(frame, [468, 500], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const marker = interpolate(frame, [462, 478], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  const exit = interpolate(frame, [FINAL - 10, FINAL], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const pointGlow = interpolate(frame, [392, 400, 430], [0, 1, 0.35], clamp);

  const rise = (at: number) => {
    const s = spring({ frame: frame - at, fps, config: { damping: 15, stiffness: 170 } });
    return { opacity: s, transform: `translateY(${(1 - s) * 50}px)` };
  };

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(80% 60% at 70% 20%, #ffe3d3, ${C.cream} 70%)`,
        overflow: "hidden",
        transform: `scale(${1 + exit * 0.6})`,
        filter: `blur(${exit * 24}px)`,
        opacity: 1 - exit * 0.4,
      }}
    >
      {/* The sheet */}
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
          boxShadow: "0 60px 120px -40px rgba(80,30,0,0.45), 0 0 0 1px rgba(0,0,0,0.04)",
          transform: `perspective(1800px) rotateX(${(1 - slam) * 28}deg) rotateZ(${(1 - slam) * -6 + 1.5}deg) scale(${interpolate(slam, [0, 1], [1.35, 1]) * (1 + kick * 0.008)})`,
          transformOrigin: "50% 30%",
        }}
      >
        <div style={{ padding: "70px 70px", transform: `translateY(${-scroll * 760}px)` }}>
          <div style={{ fontFamily: sans, fontSize: 28, fontWeight: 700, letterSpacing: 7, color: C.accent, ...rise(DROP2 + 6) }}>{t.kicker}</div>
          <div style={{ fontFamily: serif, fontSize: 96, lineHeight: 1.02, marginTop: 22, minHeight: 200, color: C.ink }}>
            <Typed text={t.title} from={DROP2 + 12} speed={0.9} />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 30, padding: 22, borderRadius: 30, background: "#f6f6f6", ...rise(DROP2 + 36) }}>
            <Img src={staticFile("rayan/avatar.webp")} style={{ width: 76, height: 76, borderRadius: "50%" }} />
            <div style={{ fontFamily: sans }}>
              <div style={{ fontSize: 32, fontWeight: 700 }}>Rayan</div>
              <div style={{ fontSize: 26, color: C.muted }}>★★★★★</div>
            </div>
          </div>

          <div style={{ borderTop: `2px solid ${C.line}`, marginTop: 44, paddingTop: 36, ...rise(DROP2 + 45) }}>
            <div style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, letterSpacing: 7, color: C.accent }}>{t.chapter} 1</div>
            <div style={{ fontFamily: serif, fontSize: 64, lineHeight: 1.05, marginTop: 10 }}>{t.chapters[0]}</div>
          </div>
          <div style={{ fontFamily: sans, fontSize: 38, lineHeight: 1.45, color: "#333", marginTop: 22, minHeight: 112 }}>
            <Typed text={t.para} from={DROP2 + 58} speed={2.4} caretColor={C.accent} />
          </div>

          <div style={{ marginTop: 26, padding: 24, borderRadius: 36, background: C.chat, ...rise(450) }}>
            <div style={{ transform: `scale(${interpolate(spring({ frame: frame - 452, fps, config: { damping: 9, stiffness: 240 } }), [0, 1], [0.5, 1])})`, transformOrigin: "left center" }}>
              <Bubble me={false} name={t.other} text={t.quote} scale={0.85} />
            </div>
          </div>

          <div style={{ marginTop: 34, fontFamily: serif, fontStyle: "italic", fontSize: 54, lineHeight: 1.25, ...rise(458) }}>
            <span
              style={{
                backgroundImage: `linear-gradient(transparent 55%, rgba(255,90,31,0.32) 55%)`,
                backgroundSize: `${marker * 100}% 100%`,
                backgroundRepeat: "no-repeat",
              }}
            >
              {t.highlight}
            </span>
          </div>

          {[1, 2].map((n) => (
            <div key={n} style={{ borderTop: `2px solid ${C.line}`, marginTop: 50, paddingTop: 36, ...rise(474 + n * 12) }}>
              <div style={{ fontFamily: sans, fontSize: 24, fontWeight: 700, letterSpacing: 7, color: C.accent }}>
                {t.chapter} {n + 1}
              </div>
              <div style={{ fontFamily: serif, fontSize: 64, lineHeight: 1.05, marginTop: 10 }}>{t.chapters[n]}</div>
              {n === 1 ? (
                <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 16 }}>
                  {[96, 100, 82, 64].map((w, i) => (
                    <div key={i} style={{ height: 18, borderRadius: 9, background: "#ececef", width: `${w}%`, transformOrigin: "left", transform: `scaleX(${interpolate(frame, [486 + i * 3, 496 + i * 3], [0, 1], clamp)})` }} />
                  ))}
                </div>
              ) : (
                <div style={{ fontFamily: serif, fontSize: 60, lineHeight: 1.15, marginTop: 22, color: C.ink, ...rise(505) }}>{t.verdict}</div>
              )}
            </div>
          ))}
        </div>
        {/* Where his finger lands */}
        <div
          style={{
            position: "absolute",
            left: 130,
            top: 1330,
            width: 260,
            height: 260,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(255,90,31,0.45), transparent 65%)",
            opacity: pointGlow,
            transform: `scale(${0.6 + pointGlow * 0.6})`,
          }}
        />
      </div>

      {/* Floating actions */}
      {[
        { label: `⤓ ${t.pdf}`, at: 498, x: 690, y: 80, dark: true },
        { label: `⇪ ${t.share}`, at: 508, x: 760, y: 1610, dark: false },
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

      {/* Chat types, racing across */}
      {frame >= 505 && (
        <div
          style={{
            position: "absolute",
            left: -200,
            right: -200,
            top: 1720,
            padding: "24px 0",
            background: C.ink,
            transform: `rotate(-5deg) translateY(${(1 - spring({ frame: frame - 505, fps, config: { damping: 14 } })) * 300}px)`,
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", gap: 22, transform: `translateX(${-(frame - 505) * 26}px)`, width: "max-content" }}>
            {[...t.chips, ...t.chips, ...t.chips].map((c, i) => (
              <div key={i} style={{ padding: "16px 34px", borderRadius: 999, background: i % 3 === 0 ? C.accent : "rgba(255,255,255,0.1)", color: "#fff", fontFamily: sans, fontSize: 40, fontWeight: 600, whiteSpace: "nowrap" }}>
                {c}
              </div>
            ))}
          </div>
        </div>
      )}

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
