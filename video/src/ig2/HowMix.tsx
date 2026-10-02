import type { ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, CountUp, useKick, WhatsApp } from "../kit";
import { C, DROP2, sans } from "../theme";
import { IG_LINEAR } from "../ig/copy";
import { InstagramLogo } from "../ig/ui";
import type { MixCopy } from "./copy";

// 8-12 s. How it works for both apps: export (WhatsApp or Instagram, each ticked), drop the file
// (both kinds land), Rayan reads every message (counter + scanner). Rayan cracks up.

const START = 240;
const CARD_AT = [252, 285, 318];

export function HowMix({ t, locale }: { t: MixCopy; locale: string }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(START, DROP2);
  const enter = interpolate(frame, [START - 12, START + 2], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const roll = interpolate(frame, [330, DROP2], [0, 1], clamp);
  const page = interpolate(frame, [DROP2 - 9, DROP2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  const visuals: ReactNode[] = [
    <ExportRows key="e" t={t} at={CARD_AT[0] + 6} />,
    <BothFiles key="f" t={t} at={CARD_AT[1] + 4} />,
    <Reader key="r" t={t} at={CARD_AT[2] + 2} locale={locale} />,
  ];

  return (
    <AbsoluteFill style={{ background: C.cream, overflow: "hidden", transform: `translateX(${enter * 1300}px)`, filter: `blur(${enter * 26}px)` }}>
      <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(0,0,0,0.07) 2.2px, transparent 2.4px)", backgroundSize: "44px 44px", backgroundPosition: `0 ${-frame * 0.8}px` }} />

      {t.steps.map((step, i) => {
        const s = spring({ frame: frame - CARD_AT[i], fps, config: { damping: 11, stiffness: 190, mass: 0.7 } });
        const jitter = roll * 5 * Math.sin(frame * 3 + i);
        return frame >= CARD_AT[i] ? (
          <div
            key={i}
            style={{
              position: "absolute",
              left: 60,
              right: 60,
              top: 150 + i * 400,
              height: 360,
              borderRadius: 52,
              background: "#fff",
              boxShadow: "0 30px 60px -30px rgba(0,0,0,0.3)",
              display: "flex",
              alignItems: "center",
              gap: 30,
              padding: "0 40px",
              fontFamily: sans,
              transform: `translateX(${(1 - s) * (i % 2 ? 900 : -900)}px) rotate(${(1 - s) * (i % 2 ? 8 : -8) + jitter}deg) scale(${1 + kick * 0.012})`,
            }}
          >
            <div style={{ width: 400 }}>
              <div
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: "50%",
                  background: IG_LINEAR,
                  color: "#fff",
                  fontSize: 48,
                  fontWeight: 900,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {i + 1}
              </div>
              <div style={{ marginTop: 18, fontSize: 50, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.05 }}>{step.title}</div>
              <div style={{ marginTop: 10, fontSize: 30, color: C.muted }}>{step.sub}</div>
            </div>
            <div style={{ flex: 1, height: 290, borderRadius: 36, background: "#f6f4f8", position: "relative", overflow: "hidden" }}>{visuals[i]}</div>
          </div>
        ) : null;
      })}

      {/* Privacy, while the file drops in */}
      {frame >= 298 && (
        <div
          style={{
            position: "absolute",
            left: 60,
            top: 1420,
            width: 470,
            padding: "26px 30px",
            borderRadius: 36,
            background: C.ink,
            color: "#fff",
            fontFamily: sans,
            boxShadow: "0 24px 50px -20px rgba(0,0,0,0.5)",
            transform: `scale(${spring({ frame: frame - 298, fps, config: { damping: 9, stiffness: 220, mass: 0.6 } })}) rotate(-3deg)`,
            transformOrigin: "left center",
          }}
        >
          <div style={{ fontSize: 56 }}>🔒</div>
          {t.privacy.map((line, i) => (
            <div
              key={line}
              style={{
                fontSize: i === 0 ? 40 : 34,
                fontWeight: i === 0 ? 800 : 600,
                opacity: interpolate(frame, [302 + i * 6, 310 + i * 6], [0, 1], clamp),
                color: i === 0 ? "#fff" : "rgba(255,255,255,0.75)",
                marginTop: 4,
              }}
            >
              {i ? `· ${line}` : line}
            </div>
          ))}
        </div>
      )}

      {/* Rayan laughing at "Didi ?" */}
      <Sequence from={326} layout="none">
        <div
          style={{
            position: "absolute",
            left: 560,
            top: 1330,
            width: 520,
            height: 921,
            transform: `translateY(${interpolate(spring({ frame: frame - 326, fps, config: { damping: 13 } }), [0, 1], [500, 0])}px)`,
          }}
        >
          <OffthreadVideo src={staticFile("rayan/laugh.webm")} transparent muted style={{ width: 520, height: 921 }} />
        </div>
      </Sequence>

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
            boxShadow: `0 0 0 2000px rgba(255,255,255,${page * 0.6})`,
          }}
        />
      )}
    </AbsoluteFill>
  );
}

function ExportRows({ t, at }: { t: MixCopy; at: number }) {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18, padding: "0 24px", fontFamily: sans }}>
      {t.exportRows.map((row, i) => {
        const tick = spring({ frame: frame - (at + i * 10), fps: 30, config: { damping: 9, stiffness: 240 } });
        return (
          <div key={row.label} style={{ display: "flex", alignItems: "center", gap: 16, background: "#fff", borderRadius: 24, padding: "16px 20px" }}>
            <span style={{ borderRadius: 14, overflow: "hidden", display: "flex" }}>{row.app === "wa" ? <WhatsApp size={56} /> : <InstagramLogo size={56} />}</span>
            <span style={{ flex: 1, fontSize: 28, fontWeight: 600 }}>{row.label}</span>
            <span style={{ width: 44, height: 44, borderRadius: "50%", background: row.app === "wa" ? "#25D366" : IG_LINEAR, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 900, transform: `scale(${tick})` }}>✓</span>
          </div>
        );
      })}
    </div>
  );
}

function BothFiles({ t, at }: { t: MixCopy; at: number }) {
  const frame = useCurrentFrame();
  const files = [
    { icon: <WhatsApp size={60} />, name: t.files.wa, x: -60, y: -48, r: -6 },
    { icon: <InstagramLogo size={60} />, name: t.files.ig, x: 50, y: 40, r: 5 },
  ];
  const lock = spring({ frame: frame - (at + 22), fps: 30, config: { damping: 10 } });
  return (
    <div style={{ position: "absolute", inset: 18, borderRadius: 28, border: "4px dashed #c9b6ea", fontFamily: sans }}>
      {files.map((f, i) => {
        const drop = interpolate(frame, [at + i * 8, at + i * 8 + 14], [0, 1], { ...clamp, easing: Easing.bezier(0.3, 1.4, 0.5, 1) });
        return (
          <div
            key={f.name}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "14px 20px",
              borderRadius: 24,
              background: "#fff",
              boxShadow: "0 20px 40px -18px rgba(0,0,0,0.35)",
              transform: `translate(calc(-50% + ${f.x}px), calc(-50% + ${f.y + (1 - drop) * -260}px)) rotate(${f.r + (1 - drop) * -14}deg)`,
              opacity: drop > 0 ? 1 : 0,
            }}
          >
            <span style={{ borderRadius: 14, overflow: "hidden", display: "flex" }}>{f.icon}</span>
            <span style={{ fontSize: 28, fontWeight: 700 }}>{f.name}</span>
          </div>
        );
      })}
      <span style={{ position: "absolute", bottom: 12, right: 16, fontSize: 40, transform: `scale(${lock})` }}>🔒</span>
    </div>
  );
}

function Reader({ t, at, locale }: { t: MixCopy; at: number; locale: string }) {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: sans, background: "#eef3fc" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: `${50 + 42 * Math.sin(frame / 6)}%`, height: 4, background: "#4f8ff7", boxShadow: "0 0 30px 10px rgba(79,143,247,0.4)" }} />
      <CountUp to={18429} from={at} length={26} locale={locale} style={{ fontSize: 96, fontWeight: 900, color: "#1d3f7a", letterSpacing: -3 }} />
      <span style={{ fontSize: 30, fontWeight: 600, color: "#5577a8" }}>{t.read}</span>
    </div>
  );
}
