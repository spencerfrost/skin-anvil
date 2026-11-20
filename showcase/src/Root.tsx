import React from "react";
import { Composition, Still } from "remotion";
import { OG, OgCard } from "./OgCard";
import { evenBeats } from "./beats";
import { SkinSheet } from "./dev/SkinSheet";
import { FPS, SHOWCASE_FRAMES, Showcase } from "./Showcase";
import { LOAD_SHOT_BEATS, LoadShot } from "./shots/LoadShot";
import { MIX_SHOT_BEATS, MixShot } from "./shots/MixShot";
import { PAINT_SHOT_BEATS, PaintShot } from "./shots/PaintShot";
import { LAYERS_SHOT_BEATS, LayersShot } from "./shots/LayersShot";
import { DOWNLOAD_SHOT_BEATS, DownloadShot } from "./shots/DownloadShot";
import { CLOSE_SHOT_BEATS, CloseShot } from "./shots/CloseShot";
import { OPEN_SHOT_BEATS, OpenShot } from "./shots/OpenShot";

const SIZE = { fps: FPS, width: 1920, height: 1080 } as const;
/** A shot rendered on its own runs on evenly spaced beats at the song's tempo. */
const beatsLong = (n: number) => evenBeats(FPS)[n];

export const Root: React.FC = () => (
  <>
    <Composition id="Showcase" component={Showcase} durationInFrames={SHOWCASE_FRAMES} {...SIZE} />
    <Composition id="OpenShot" component={OpenShot} durationInFrames={beatsLong(OPEN_SHOT_BEATS)} {...SIZE} />
    <Composition id="LoadShot" component={LoadShot} durationInFrames={beatsLong(LOAD_SHOT_BEATS)} {...SIZE} />
    <Composition id="MixShot" component={MixShot} durationInFrames={beatsLong(MIX_SHOT_BEATS)} {...SIZE} />
    <Composition id="PaintShot" component={PaintShot} durationInFrames={beatsLong(PAINT_SHOT_BEATS)} {...SIZE} />
    <Composition id="LayersShot" component={LayersShot} durationInFrames={beatsLong(LAYERS_SHOT_BEATS)} {...SIZE} />
    <Composition id="DownloadShot" component={DownloadShot} durationInFrames={beatsLong(DOWNLOAD_SHOT_BEATS)} {...SIZE} />
    <Composition id="CloseShot" component={CloseShot} durationInFrames={beatsLong(CLOSE_SHOT_BEATS)} {...SIZE} />
    <Still id="OgCard" component={OgCard} {...OG} />
    <Composition id="SkinSheet" component={SkinSheet} durationInFrames={120} {...SIZE} />
  </>
);
