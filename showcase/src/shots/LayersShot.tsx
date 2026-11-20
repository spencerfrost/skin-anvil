import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BeatFrames, evenBeats } from "../beats";
import { cursorAt, pressAt } from "../components/cursorPath";
import { EditorModal, MODAL, OVERLAY_BTN, SAVE_BTN, SWATCH } from "../components/EditorModal";
import { Headline } from "../components/Headline";
import { AppPage } from "../components/AppPage";
import { ClickRing, Cursor } from "../components/McUI";
import { PartPose } from "../components/Skin3D";
import { OVERLAY_PARTS, Part } from "../skins/layout";
import { PAINT, SKINS } from "../skins/originals";
import { PAINT_EDITS, TABARD_BLUE, TABARD_FILLS, editedAfter } from "../story";
import { MOVE, clamp, glide } from "../theme";
import { FULL, View, aimOnModel, blendView } from "./PaintShot";

/**
 * LAYERS: Overlay Layer is picked and, as in the app (PaintViewport3D shows
 * the outer layer only while it's the target), the overlay appears on the
 * model: hat panels, tabard, cuffs. "Layer by layer." The colour goes blue
 * and the bucket recolours the knight's tabard on the model itself, front
 * then back, without touching the armour under it. The cursor ends on Save
 * Changes.
 */
export const LAYERS_SHOT_BEATS = 8;

const FRONT_VIEW: View = { yaw: -0.3, pitch: 0.12, zoom: 1.45, center: [0, 1] };
const BACK_VIEW: View = { yaw: Math.PI - 0.3, pitch: 0.12, zoom: 1.45, center: [0, 1] };
const END_VIEW: View = { yaw: Math.PI * 2 + 0.45, pitch: 0.12, zoom: 1.45, center: [0, 1] };

/** The click on Overlay Layer, and the overlay appearing a beat-fraction later. */
const REVEAL = 3;

export const LayersShot: React.FC<{ beats?: BeatFrames }> = ({ beats = evenBeats() }) => {
  const frame = useCurrentFrame();
  const B = beats;
  const kIn = interpolate(frame, [0, MOVE + 4], [0, 1], { ...clamp, easing: glide });
  const kBack = interpolate(frame, [B[5] - 8, B[5] + 8], [0, 1], { ...clamp, easing: glide });
  const kEnd = interpolate(frame, [B[7] - MOVE, B[8] - 2], [0, 1], { ...clamp, easing: glide });
  const startView = { ...FULL, yaw: FULL.yaw! - Math.PI * 4 };
  const view = blendView(blendView(blendView(startView, FRONT_VIEW, kIn), BACK_VIEW, kBack), END_VIEW, kEnd);

  // The overlay comes on with a small pop.
  const pop = interpolate(frame - REVEAL, [0, 16], [1, 0], clamp);
  const poses: Partial<Record<Part, PartPose>> = {};
  for (const part of OVERLAY_PARTS) poses[part] = { scale: 1 + 0.12 * pop * pop, flash: pop * 0.7 };
  // Each bucket fill flashes the tabard.
  const fillFlash = Math.max(interpolate(frame - B[4], [0, 14], [1, 0], clamp), interpolate(frame - B[6], [0, 14], [1, 0], clamp));
  if (fillFlash > 0 && frame >= B[4]) poses.Jacket = { flash: fillFlash * 0.6 };

  const fills = (frame >= B[4] ? 1 : 0) + (frame >= B[6] ? 1 : 0);
  const pixels = editedAfter(PAINT_EDITS + fills);
  const blue = frame >= B[3];

  const overlayBtn = { x: OVERLAY_BTN.x + OVERLAY_BTN.w / 2, y: OVERLAY_BTN.y + 40 };
  const swatch = { x: SWATCH.x + 32, y: SWATCH.y + 36 };
  const front = aimOnModel(TABARD_FILLS[0].aim, FRONT_VIEW);
  const back = aimOnModel(TABARD_FILLS[1].aim, BACK_VIEW);
  const save = { x: SAVE_BTN.x + SAVE_BTN.w / 2, y: SAVE_BTN.y + 40 };
  const clicks = [
    { f: 0, ...overlayBtn },
    { f: B[3] - 1, ...swatch },
    { f: B[4], ...front },
    { f: B[6], ...back },
  ];
  const cur = cursorAt(frame, [...clicks, { f: B[8] - 2, ...save }], 14);

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: "scale(1.085)" }}>
        <AppPage frame={frame} slots={SKINS.map((s, i) => ({ pixels: s.pixels, typed: i === 0 ? "" : s.name }))} selected={{}} merged={null} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "rgba(0,0,0,0.7)" }} />
      <div style={{ position: "absolute", left: MODAL.x, top: MODAL.y, width: MODAL.w, height: MODAL.h }}>
        <EditorModal
          pixels={pixels}
          tool="bucket"
          paint={blue ? TABARD_BLUE : PAINT}
          layer="outer"
          canUndo
          view3D={{ ...view, poses, showOverlay: frame >= REVEAL }}
          press={{ overlay: pressAt(frame, 0), swatch: pressAt(frame, B[3] - 1) }}
          swatchPop={interpolate(frame - B[3], [0, 14], [1, 0], clamp)}
        />
      </div>
      {clicks.map((c, i) => (
        <ClickRing key={i} x={c.x} y={c.y} t={frame - c.f} />
      ))}
      <Cursor x={cur.x} y={cur.y} />
      <Headline text="Layer by layer." at={B[1]} out={B[3] - 12} y={900} />
    </AbsoluteFill>
  );
};
