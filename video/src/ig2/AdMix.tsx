import type { ReactNode } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Flash, Grain, Shake } from "../kit";
import { DROP1, DROP2} from "../theme";
import { MIX_FINAL as FINAL } from "./timing";
import { MIX_COPY, type MixLang } from "./copy";
import { EndMix } from "./EndMix";
import { HookMix } from "./HookMix";
import { HowMix } from "./HowMix";
import { ReportMix } from "./ReportMix";
import { RevealMix } from "./RevealMix";

// 25 s: WhatsApp as the base, Instagram as the brand-new feature. Rules: video/ART_DIRECTION.md.
export const MIX_DURATION = 750;

function Window({ from, to, children }: { from: number; to: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  return frame >= from && frame < to ? <AbsoluteFill>{children}</AbsoluteFill> : null;
}

const LOCALES: Record<MixLang, string> = { fr: "fr-FR", en: "en-US", es: "es-MX" };

export function AdMix({ lang }: { lang: MixLang }) {
  const t = MIX_COPY[lang];
  const locale = LOCALES[lang];
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      <Shake at={[DROP1, 180, DROP2, 468, FINAL]}>
        <Window from={0} to={DROP1 + 1}>
          <HookMix t={t} />
        </Window>
        <Window from={DROP1} to={241}>
          <RevealMix t={t} />
        </Window>
        <Window from={228} to={DROP2}>
          <HowMix t={t} locale={locale} />
        </Window>
        <Window from={DROP2} to={FINAL}>
          <ReportMix t={t} locale={locale} />
        </Window>
        <Window from={FINAL} to={MIX_DURATION}>
          <EndMix t={t} />
        </Window>
      </Shake>
      <Flash at={DROP1} />
      <Flash at={180} color="#d62976" length={8} />
      <Flash at={DROP2} length={7} />
      <Flash at={FINAL} color="#ff5a1f" length={10} />
      <Grain dark={frame >= FINAL || (frame > 100 && frame < DROP1)} />
      <Audio src={staticFile("music-ig2.wav")} />
    </AbsoluteFill>
  );
}
