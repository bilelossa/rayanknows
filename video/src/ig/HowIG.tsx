import type { ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, useKick } from "../kit";
import { C, DROP2, sans } from "../theme";
import { IG_LINEAR, type IgCopy } from "./copy";
import { InstagramLogo, StoryAvatar } from "./ui";

// 8-12 s. How it works, three cards slammed on the beats, each with its own little animation:
// toggles switching on, the zip dropping in, the conversation list with a tap. Rayan cracks up.

const START = 240;
const CARD_AT = [252, 285, 318];

export function HowIG({ t }: { t: IgCopy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(START, DROP2);
  const enter = interpolate(frame, [START - 12, START + 2], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const roll = interpolate(frame, [330, DROP2], [0, 1], clamp);
  const page = interpolate(frame, [DROP2 - 9, DROP2], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  const visuals: ReactNode[] = [<Toggles key="t" t={t} at={CARD_AT[0] + 8} />, <ZipDrop key="z" t={t} at={CARD_AT[1] + 6} />, <Threads key="l" t={t} at={CARD_AT[2] + 4} />];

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

function Toggles({ t, at }: { t: IgCopy; at: number }) {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22, padding: "0 30px", fontFamily: sans }}>
      {t.toggles.map((label, i) => {
        const on = interpolate(frame, [at + i * 10, at + i * 10 + 6], [0, 1], clamp);
        return (
          <div key={label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#fff", borderRadius: 24, padding: "20px 24px" }}>
            <span style={{ fontSize: 32, fontWeight: 600 }}>{label}</span>
            <span style={{ width: 86, height: 50, borderRadius: 25, background: on > 0.5 ? "#3f6bff" : "#dcdce3", position: "relative", transition: "none" }}>
              <span style={{ position: "absolute", top: 5, left: 5 + on * 36, width: 40, height: 40, borderRadius: "50%", background: "#fff", boxShadow: "0 2px 6px rgba(0,0,0,0.2)" }} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ZipDrop({ t, at }: { t: IgCopy; at: number }) {
  const frame = useCurrentFrame();
  const drop = interpolate(frame, [at, at + 14], [0, 1], { ...clamp, easing: Easing.bezier(0.3, 1.4, 0.5, 1) });
  const lock = spring({ frame: frame - (at + 16), fps: 30, config: { damping: 10 } });
  return (
    <div style={{ position: "absolute", inset: 18, borderRadius: 28, border: "4px dashed #c9b6ea", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: sans }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 18,
          padding: "18px 24px",
          borderRadius: 26,
          background: "#fff",
          boxShadow: "0 20px 40px -18px rgba(0,0,0,0.35)",
          transform: `translateY(${(1 - drop) * -260}px) rotate(${(1 - drop) * -14}deg)`,
        }}
      >
        <InstagramLogo size={74} />
        <span style={{ fontSize: 32, fontWeight: 700 }}>{t.zip}</span>
      </div>
      <span style={{ position: "absolute", bottom: 14, right: 18, fontSize: 40, transform: `scale(${lock})` }}>🔒</span>
    </div>
  );
}

function Threads({ t, at }: { t: IgCopy; at: number }) {
  const frame = useCurrentFrame();
  const tap = interpolate(frame, [at + 14, at + 24], [0, 1], clamp);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 12, padding: "0 22px", fontFamily: sans }}>
      {t.threads.map((th, i) => {
        const s = interpolate(frame, [at + i * 3, at + i * 3 + 8], [0, 1], clamp);
        const picked = i === 0 && tap > 0;
        return (
          <div
            key={th.name}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              background: picked ? "#efe7ff" : "#fff",
              borderRadius: 22,
              padding: "12px 16px",
              opacity: s,
              transform: `translateY(${(1 - s) * 20}px) scale(${picked ? 1 + 0.04 * Math.sin(tap * Math.PI) : 1})`,
              outline: picked ? "3px solid #a033ff" : "none",
            }}
          >
            <StoryAvatar size={58} letter={th.name.charAt(0)} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 28, fontWeight: 700 }}>{th.name}</div>
              <div style={{ fontSize: 20, color: C.muted, whiteSpace: "nowrap" }}>{th.meta}</div>
            </div>
          </div>
        );
      })}
      {tap > 0 && tap < 1 && (
        <div style={{ position: "absolute", left: 120, top: 70, width: 90, height: 90, borderRadius: "50%", border: "4px solid #a033ff", opacity: 1 - tap, transform: `scale(${0.4 + tap})` }} />
      )}
    </div>
  );
}
