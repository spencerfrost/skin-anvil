import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BeatFrames, evenBeats } from "../beats";
import { AppPage, Slot, searchButtonAt, selectorAt } from "../components/AppPage";
import { cursorAt, pressAt } from "../components/cursorPath";
import { Headline } from "../components/Headline";
import { Cursor } from "../components/McUI";
import { FigureFront } from "../components/SkinCanvas";
import { SKINS } from "../skins/originals";
import { FIRST_SELECTION, mergedAfter } from "../story";
import { MOVE, clamp, color, font, glide } from "../theme";

/**
 * LOAD: "Load any skin." The page's cards glide in; a skin file is dropped on
 * Skin 1's "Upload Skin", then three more are fetched by name through
 * "Search by name or UUID...", landing every other beat.
 */
export const LOAD_SHOT_BEATS = 12;

/** Which beat each skin lands on (every other beat); fetched names type in over the beat before. */
const LANDS = [4, 6, 8, 10];

/**
 * The 3D preview's walk (the app runs skinview3d's WalkingAnimation). Shots
 * pass the video frame (frame + t0), so the cycle carries across cuts.
 */
export const walkView = (frame: number) => ({ walk: frame * 0.13, swing: 0.45, yaw: -0.45 + Math.sin(frame / 45) * 0.12 });

export const LoadShot: React.FC<{ beats?: BeatFrames; t0?: number }> = ({ beats = evenBeats(), t0 = 0 }) => {
  const frame = useCurrentFrame();
  const B = beats;
  const cardIn = [0, 1, 2, 3, 4].map((i) => interpolate(frame, [B[2] + i * 3, B[2] + i * 3 + MOVE + 4], [0, 1], { ...clamp, easing: glide }));

  const slots: Slot[] = SKINS.map((s, i) => {
    const land = B[LANDS[i]];
    if (i === 0) {
      return {
        pixels: frame >= land ? s.pixels : null,
        dropGlow: interpolate(frame, [land - 12, land - 4, land, land + 12], [0, 1, 1, 0], clamp),
      };
    }
    const typeFrom = B[LANDS[i] - 1] - 8;
    const typeTo = land - 8;
    const typed = Math.round(interpolate(frame, [typeFrom, typeTo], [0, s.name.length], clamp));
    return {
      pixels: frame >= land ? s.pixels : null,
      typed: s.name.slice(0, typed),
      caret: frame >= typeFrom && frame < land,
      searchPress: pressAt(frame, typeTo + 1),
      loading: frame > typeTo + 1 && frame < land,
    };
  });
  const loaded = frame >= B[LANDS[0]];

  // The cursor carries knight.png in, drops it, then clicks each Search as its name finishes.
  const drop = selectorAt(0);
  const dropAt = { x: drop.x + 256, y: drop.y + 128 };
  const btn = (i: number) => ({ x: searchButtonAt(i).x + 40, y: searchButtonAt(i).y + 44 });
  const keys = [
    { f: B[2], x: -120, y: 260 },
    { f: B[LANDS[0]] - 3, ...dropAt },
    ...[1, 2, 3].map((i) => ({ f: B[LANDS[i]] - 8, ...btn(i) })),
    { f: B[11], x: 1100, y: 700 },
  ];
  const cur = cursorAt(frame, keys, 18);
  const carrying = frame < B[LANDS[0]];
  const fileDrop = interpolate(frame, [B[LANDS[0]] - 4, B[LANDS[0]]], [1, 0.4], clamp);

  // A slow push in once everything is loaded.
  const push = interpolate(frame, [B[7], B[LOAD_SHOT_BEATS]], [1, 1.035], clamp);

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${push})` }}>
        <AppPage
          frame={frame}
          slots={slots}
          selected={loaded ? FIRST_SELECTION : {}}
          merged={loaded ? mergedAfter(0) : null}
          view3D={walkView(frame + t0)}
          cardIn={cardIn}
        />
        {carrying && frame >= B[2] && (
          <div
            style={{
              position: "absolute",
              left: cur.x - 70,
              top: cur.y - 30,
              width: 200,
              padding: 12,
              background: "rgba(30,30,30,0.85)",
              border: "3px solid #000",
              boxShadow: "0 18px 40px rgba(0,0,0,0.5)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
              transform: `rotate(-6deg) scale(${fileDrop})`,
            }}
          >
            <FigureFront pixels={SKINS[0].pixels} scale={1.4} />
            <div style={{ fontFamily: font.minecraft, fontSize: 24, color: color.textWhite }}>{SKINS[0].name}</div>
          </div>
        )}
        {frame >= B[2] && <Cursor x={cur.x} y={cur.y} />}
      </AbsoluteFill>
      <Headline text="Load any skin." at={B[0]} out={B[2] - 10} />
    </AbsoluteFill>
  );
};
