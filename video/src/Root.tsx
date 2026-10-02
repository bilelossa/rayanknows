import { Composition } from "remotion";
import { Ad } from "./Ad";
import { AdIG } from "./ig/AdIG";
import { DURATION, FPS } from "./theme";

export function Root() {
  return (
    <>
      <Composition id="AdFR" component={Ad} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} defaultProps={{ lang: "fr" as const }} />
      <Composition id="AdEN" component={Ad} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} defaultProps={{ lang: "en" as const }} />
      <Composition id="AdIGFR" component={AdIG} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} defaultProps={{ lang: "fr" as const }} />
      <Composition id="AdIGEN" component={AdIG} durationInFrames={DURATION} fps={FPS} width={1080} height={1920} defaultProps={{ lang: "en" as const }} />
    </>
  );
}
