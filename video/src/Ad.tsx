import type { ReactNode } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { COPY, type Lang } from "./copy";
import { Flash, Grain, Shake } from "./kit";
import { End } from "./scenes/End";
import { Hook } from "./scenes/Hook";
import { Meet } from "./scenes/Meet";
import { Read } from "./scenes/Read";
import { Report } from "./scenes/Report";
import { DROP1, DROP2, FINAL } from "./theme";

// Scenes keep absolute frame numbers (so every cue matches the music); each one is only drawn
// inside its window, and windows overlap where a transition needs both scenes on screen.
function Window({ from, to, children }: { from: number; to: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  return frame >= from && frame < to ? <AbsoluteFill>{children}</AbsoluteFill> : null;
}

export function Ad({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const locale = lang === "fr" ? "fr-FR" : "en-US";
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      <Shake at={[DROP1, DROP2, FINAL]}>
        <Window from={0} to={DROP1 + 1}>
          <Hook t={t} />
        </Window>
        <Window from={DROP1} to={241}>
          <Meet t={t} />
        </Window>
        <Window from={228} to={DROP2}>
          <Read t={t} locale={locale} />
        </Window>
        <Window from={DROP2} to={FINAL}>
          <Report t={t} />
        </Window>
        <Window from={FINAL} to={600}>
          <End t={t} />
        </Window>
      </Shake>
      <Flash at={DROP1} />
      <Flash at={DROP2} length={7} />
      <Flash at={FINAL} color="#ff5a1f" length={10} />
      <Grain dark={frame >= FINAL || (frame > 90 && frame < DROP1)} />
      <Audio src={staticFile("music.wav")} />
    </AbsoluteFill>
  );
}
