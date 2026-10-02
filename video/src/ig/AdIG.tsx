import type { ReactNode } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import type { Lang } from "../copy";
import { Flash, Grain, Shake } from "../kit";
import { DROP1, DROP2, FINAL } from "../theme";
import { IG_COPY } from "./copy";
import { EndIG } from "./EndIG";
import { HookIG } from "./HookIG";
import { HowIG } from "./HowIG";
import { ReportIG } from "./ReportIG";
import { RevealIG } from "./RevealIG";

// The Instagram launch ad: same rhythm and rules as the first one (video/ART_DIRECTION.md).
function Window({ from, to, children }: { from: number; to: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  return frame >= from && frame < to ? <AbsoluteFill>{children}</AbsoluteFill> : null;
}

export function AdIG({ lang }: { lang: Lang }) {
  const t = IG_COPY[lang];
  const locale = lang === "fr" ? "fr-FR" : "en-US";
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      <Shake at={[DROP1, DROP2, FINAL]}>
        <Window from={0} to={DROP1 + 1}>
          <HookIG t={t} />
        </Window>
        <Window from={DROP1} to={241}>
          <RevealIG t={t} />
        </Window>
        <Window from={228} to={DROP2}>
          <HowIG t={t} />
        </Window>
        <Window from={DROP2} to={FINAL}>
          <ReportIG t={t} locale={locale} />
        </Window>
        <Window from={FINAL} to={600}>
          <EndIG t={t} />
        </Window>
      </Shake>
      <Flash at={DROP1} color="#fff" />
      <Flash at={DROP2} length={7} />
      <Flash at={FINAL} color="#d62976" length={10} />
      <Grain dark={frame >= FINAL || (frame > 90 && frame < DROP1)} />
      <Audio src={staticFile("music-ig.wav")} />
    </AbsoluteFill>
  );
}
