import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { Bubble, clamp, useKick, WhatsApp } from "../kit";
import { BEAT, C, DROP1, sans } from "../theme";
import { DmBubble, InstagramLogo, StoryAvatar } from "../ig/ui";
import type { MixCopy } from "./copy";

// 0-4 s. A couple's argument: it starts on WhatsApp (one message per beat), an app-switch swipe,
// and it carries on in Instagram DMs the next day, ending on "Seen". Then everything dives into the drop.

const SWITCH = 56;

export function HookMix({ t }: { t: MixCopy }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const kick = useKick(0, SWITCH, 30);
  const swipe = interpolate(frame, [SWITCH - 4, SWITCH + 10], [0, 1], { ...clamp, easing: Easing.bezier(0.7, 0, 0.2, 1) });
  const dive = interpolate(frame, [DROP1 - 14, DROP1], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });

  return (
    <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
      {/* WhatsApp */}
      <Screen x={-swipe * 1150} r={-swipe * 8} scale={1 - Math.sin(swipe * Math.PI) * 0.12}>
        <AbsoluteFill style={{ background: C.chat }} />
        <AppLabel icon={<WhatsApp size={44} />} name="WhatsApp" />
        <Header avatar={<Letter letter={t.other.charAt(0)} />} title={t.other} sub="" />
        <DayPill text={t.waDay} />
        <Thread frame={frame} fps={fps} start={0} kick={kick}>
          {(i) => <Bubble me={t.wa[i].me} name={t.wa[i].me ? undefined : t.other} text={t.wa[i].text} scale={1.1} />}
        </Thread>
      </Screen>

      {/* Instagram, the next day */}
      <Screen x={(1 - swipe) * 1150} r={(1 - swipe) * 8} scale={(1 - Math.sin(swipe * Math.PI) * 0.12) * (1 + dive * 2.2)} opacity={1 - dive}>
        <AbsoluteFill style={{ background: "#fff" }} />
        <AppLabel icon={<InstagramLogo size={44} />} name="Instagram" />
        <Header avatar={<StoryAvatar size={96} letter={t.other.charAt(0)} />} title={t.handle} sub={t.active} />
        <DayPill text={t.igDay} />
        <IgThread frame={frame} fps={fps} t={t} />
      </Screen>
    </AbsoluteFill>
  );
}

function Screen({ x, r, scale, opacity = 1, children }: { x: number; r: number; scale: number; opacity?: number; children: React.ReactNode }) {
  return (
    <AbsoluteFill style={{ transform: `translateX(${x}px) rotate(${r}deg) scale(${scale})`, opacity, borderRadius: 40, overflow: "hidden" }}>
      {children}
    </AbsoluteFill>
  );
}

function AppLabel({ icon, name }: { icon: React.ReactNode; name: string }) {
  return (
    <div style={{ position: "absolute", top: 44, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 22px 10px 12px", borderRadius: 999, background: "rgba(255,255,255,0.92)", boxShadow: "0 8px 24px -10px rgba(0,0,0,0.3)", fontFamily: sans, fontSize: 30, fontWeight: 700 }}>
        <span style={{ borderRadius: 12, overflow: "hidden", display: "flex" }}>{icon}</span>
        {name}
      </div>
    </div>
  );
}

function Header({ avatar, title, sub }: { avatar: React.ReactNode; title: string; sub: string }) {
  return (
    <>
      <div style={{ position: "absolute", top: 130, left: 0, right: 0, height: 170, background: "#fff", borderBottom: "2px solid #ececec" }} />
      <div style={{ position: "absolute", top: 160, left: 50, right: 50, display: "flex", alignItems: "center", gap: 24, fontFamily: sans }}>
        <span style={{ fontSize: 58, color: C.ink }}>‹</span>
        {avatar}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 44, fontWeight: 700 }}>{title}</div>
          {sub && <div style={{ fontSize: 28, color: C.muted }}>{sub}</div>}
        </div>
        <span style={{ fontSize: 46 }}>📞</span>
      </div>
    </>
  );
}

function Letter({ letter }: { letter: string }) {
  return (
    <div style={{ width: 96, height: 96, borderRadius: "50%", background: "#25D366", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: sans, fontWeight: 700, fontSize: 42 }}>
      {letter}
    </div>
  );
}

function DayPill({ text }: { text: string }) {
  return (
    <div style={{ position: "absolute", top: 350, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <span style={{ padding: "8px 22px", borderRadius: 14, background: "rgba(255,255,255,0.9)", fontFamily: sans, fontSize: 26, color: C.muted, boxShadow: "0 1px 2px rgba(0,0,0,0.08)" }}>{text}</span>
    </div>
  );
}

/** Four WhatsApp messages, one per beat, each pushing the previous ones up */
function Thread({ frame, fps, start, kick, children }: { frame: number; fps: number; start: number; kick: number; children: (i: number) => React.ReactNode }) {
  const pushed = [0, 1, 2, 3].reduce((acc, i) => acc + spring({ frame: frame - start - i * BEAT, fps, config: { damping: 16, stiffness: 160 } }), 0);
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 1240, transform: `scale(${1 + kick * 0.01})` }}>
      {[0, 1, 2, 3].map((i) => {
        const s = spring({ frame: frame - start - i * BEAT, fps, config: { damping: 11, stiffness: 210, mass: 0.7 } });
        const me = i % 2 === 1;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              top: (i - pushed + 1) * 200,
              left: me ? undefined : 0,
              right: me ? 0 : undefined,
              opacity: frame >= start + i * BEAT ? 1 : 0,
              transformOrigin: me ? "right bottom" : "left bottom",
              transform: `scale(${interpolate(s, [0, 1], [0.3, 1])}) rotate(${interpolate(s, [0, 1], [me ? 7 : -7, 0])}deg)`,
            }}
          >
            {children(i)}
          </div>
        );
      })}
    </div>
  );
}

function IgThread({ frame, fps, t }: { frame: number; fps: number; t: MixCopy }) {
  const at = [SWITCH + 12, SWITCH + 12 + BEAT];
  const seen = spring({ frame: frame - (SWITCH + 12 + 2 * BEAT), fps, config: { damping: 18 } });
  return (
    <div style={{ position: "absolute", left: 50, right: 50, top: 980 }}>
      {t.ig.map((m, i) => {
        const s = spring({ frame: frame - at[i], fps, config: { damping: 11, stiffness: 210, mass: 0.7 } });
        return (
          <div
            key={i}
            style={{
              display: "flex",
              justifyContent: m.me ? "flex-end" : "flex-start",
              alignItems: "flex-end",
              gap: 14,
              marginTop: 26,
              opacity: frame >= at[i] ? 1 : 0,
              transformOrigin: m.me ? "right bottom" : "left bottom",
              transform: `scale(${interpolate(s, [0, 1], [0.3, 1])})`,
            }}
          >
            {!m.me && <StoryAvatar size={62} letter={t.other.charAt(0)} />}
            <DmBubble me={m.me} text={m.text} scale={1.1} />
          </div>
        );
      })}
      <div style={{ textAlign: "right", marginTop: 14, fontFamily: sans, fontSize: 30, color: C.muted, opacity: seen }}>{t.seen}</div>
    </div>
  );
}
