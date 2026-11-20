import React from "react";
import { AbsoluteFill, Audio, Sequence, getStaticFiles, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BEATS, beatFramesFrom, nearestBeat } from "./beats";
import { CLOSE_SHOT_BEATS, CloseShot } from "./shots/CloseShot";
import { DOWNLOAD_SHOT_BEATS, DownloadShot } from "./shots/DownloadShot";
import { LAYERS_SHOT_BEATS, LayersShot } from "./shots/LayersShot";
import { LOAD_SHOT_BEATS, LoadShot } from "./shots/LoadShot";
import { MIX_SHOT_BEATS, MixShot } from "./shots/MixShot";
import { OPEN_SHOT_BEATS, OpenShot } from "./shots/OpenShot";
import { PAINT_SHOT_BEATS, PaintShot } from "./shots/PaintShot";

export const FPS = 30;

/**
 * The whole video runs on the soundtrack's beat grid (89 bpm, 8-bar phrases).
 * PAINT (the climax) starts on the anchor beat: the downbeat of the song's
 * second phrase, right after the fill at 0:29. The shots before it are
 * counted back from there in beats and the ones after it forward, so every
 * cut lands on a beat. That puts OPEN's logo on the drums' entrance (0:10.7),
 * the "Ready to wear." line on the quiet bar at 0:50.7 and CLOSE on
 * the third phrase (0:53.4). Order follows the app: load skins, mix parts,
 * paint, layers, download.
 */
const PAINT_TIME = 32.07;
/** "C418" by Rizzlas, Pixabay Content License. */
const SOUNDTRACK = "audio/rizzlas-rizzlas-c418-224649.mp3";
/** Frames the dissolves into LOAD and CLOSE overlap the shot before (one beat). */
const DISSOLVE = 20;

const PAINT_BEAT = nearestBeat(PAINT_TIME);
const MIX_BEAT = PAINT_BEAT - MIX_SHOT_BEATS;
const LOAD_BEAT = MIX_BEAT - LOAD_SHOT_BEATS;
const OPEN_BEAT = LOAD_BEAT - OPEN_SHOT_BEATS;
const LAYERS_BEAT = PAINT_BEAT + PAINT_SHOT_BEATS;
const DOWNLOAD_BEAT = LAYERS_BEAT + LAYERS_SHOT_BEATS;
const CLOSE_BEAT = DOWNLOAD_BEAT + DOWNLOAD_SHOT_BEATS;
const END_BEAT = CLOSE_BEAT + CLOSE_SHOT_BEATS;

/** Where in the song the video starts. */
const VIDEO_START = BEATS[OPEN_BEAT];
const SONG_TRIM_FRAMES = Math.round(VIDEO_START * FPS);
const atBeat = (beat: number) => Math.round((BEATS[beat] - VIDEO_START) * FPS);

const shot = (beat: number, next: number, dissolve = 0) => ({ from: atBeat(beat), to: atBeat(next), beat, dissolve });
const SHOTS = {
  open: shot(OPEN_BEAT, LOAD_BEAT),
  load: shot(LOAD_BEAT, MIX_BEAT, DISSOLVE),
  mix: shot(MIX_BEAT, PAINT_BEAT),
  paint: shot(PAINT_BEAT, LAYERS_BEAT),
  layers: shot(LAYERS_BEAT, DOWNLOAD_BEAT),
  download: shot(DOWNLOAD_BEAT, CLOSE_BEAT),
  close: shot(CLOSE_BEAT, END_BEAT, DISSOLVE),
};
export const SHOWCASE_FRAMES = SHOTS.close.to;

type ShotSpan = ReturnType<typeof shot>;
/** The video frame a shot's frame 0 falls on, so continuous motion (the walk cycle) carries across cuts. */
const startOf = (s: ShotSpan) => s.from - s.dissolve;
/** A shot's beats as frames from its own start (a dissolving shot starts `dissolve` frames early). */
const beatsOf = (s: ShotSpan) => beatFramesFrom(s.beat, s.from - s.dissolve, VIDEO_START, FPS);

/** The song fades out over the close card's last three beats. */
const FADE_FROM = atBeat(END_BEAT - 3);
const volume = (f: number) =>
  interpolate(f, [0, 2, FADE_FROM, SHOWCASE_FRAMES], [0, 0.9, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/** The soundtrack if it's in public/ (it isn't committed), else silence. */
const soundtrack = () => (getStaticFiles().some((f) => f.name === SOUNDTRACK) ? SOUNDTRACK : null);

const FadeIn: React.FC<{ frames: number; children: React.ReactNode }> = ({ frames, children }) => {
  const frame = useCurrentFrame();
  return <AbsoluteFill style={{ opacity: frames ? interpolate(frame, [0, frames], [0, 1], { extrapolateRight: "clamp" }) : 1 }}>{children}</AbsoluteFill>;
};

const Shot: React.FC<{ s: ShotSpan; children: React.ReactNode }> = ({ s, children }) => (
  <Sequence from={s.from - s.dissolve} durationInFrames={s.to - s.from + s.dissolve}>
    <FadeIn frames={s.dissolve}>{children}</FadeIn>
  </Sequence>
);

export const Showcase: React.FC = () => {
  const track = soundtrack();
  return (
    <>
      {track && <Audio src={staticFile(track)} trimBefore={SONG_TRIM_FRAMES} volume={volume} />}
      <Shot s={SHOTS.open}>
        <OpenShot beats={beatsOf(SHOTS.open)} />
      </Shot>
      <Shot s={SHOTS.load}>
        <LoadShot beats={beatsOf(SHOTS.load)} t0={startOf(SHOTS.load)} />
      </Shot>
      <Shot s={SHOTS.mix}>
        <MixShot beats={beatsOf(SHOTS.mix)} t0={startOf(SHOTS.mix)} />
      </Shot>
      <Shot s={SHOTS.paint}>
        <PaintShot beats={beatsOf(SHOTS.paint)} t0={startOf(SHOTS.paint)} />
      </Shot>
      <Shot s={SHOTS.layers}>
        <LayersShot beats={beatsOf(SHOTS.layers)} />
      </Shot>
      <Shot s={SHOTS.download}>
        <DownloadShot beats={beatsOf(SHOTS.download)} t0={startOf(SHOTS.download)} />
      </Shot>
      <Shot s={SHOTS.close}>
        <CloseShot beats={beatsOf(SHOTS.close)} />
      </Shot>
    </>
  );
};
