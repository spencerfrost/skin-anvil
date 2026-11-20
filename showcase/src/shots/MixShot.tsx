import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BeatFrames, evenBeats } from "../beats";
import { AppPage, EDIT_BUTTON, PREVIEW_WELL, partOnCard } from "../components/AppPage";
import { cursorAt } from "../components/cursorPath";
import { Headline } from "../components/Headline";
import { ClickRing, Cursor } from "../components/McUI";
import { PartFront } from "../components/SkinCanvas";
import { PartPose, projectTexel } from "../components/Skin3D";
import { BASE_OF, BOXES, Part } from "../skins/layout";
import { SKINS } from "../skins/originals";
import { MIX_CLICKS, mergedAfter, selectionAfter } from "../story";
import { clamp, glide } from "../theme";
import { walkView } from "./LoadShot";

/**
 * MIX: "Pick any part." One click per beat on a skin's PartSelector: the
 * part leaves its card, floats to the 3D preview and lands on the beat, the
 * live merge updating as it lands. Then the model turns slowly once, and
 * the cursor heads for Paint / Edit.
 */
export const MIX_SHOT_BEATS = 16;

/** Frames from a click to its part landing on the model. */
const FLIGHT = 10;

export const MixShot: React.FC<{ beats?: BeatFrames; t0?: number }> = ({ beats = evenBeats(), t0 = 0 }) => {
  const frame = useCurrentFrame();
  const B = beats;
  const lands = MIX_CLICKS.map((_, i) => B[i + 2]);
  const clicks = lands.map((l) => l - FLIGHT);
  const clicked = clicks.filter((c) => frame >= c).length;
  const landed = lands.filter((l) => frame >= l).length;

  // After the last part lands, the model turns once.
  const spin = interpolate(frame, [B[10], B[14]], [0, Math.PI * 2], { ...clamp, easing: glide });
  const base = walkView(frame + t0);
  const view = { ...base, yaw: base.yaw + spin };
  const viewFull = { ...view, width: PREVIEW_WELL.w, height: PREVIEW_WELL.h, zoom: 1.3 };

  const poses: Partial<Record<Part, PartPose>> = {};
  MIX_CLICKS.forEach((c, i) => {
    const t = frame - lands[i];
    if (t >= 0 && t < 16) {
      const k = 1 - t / 16;
      poses[c.part] = { scale: 1 + 0.16 * k * k, flash: k * 0.8 };
    }
  });

  const keys = [
    { f: 0, x: 1100, y: 700 },
    ...MIX_CLICKS.map((c, i) => ({ f: clicks[i], ...partOnCard(c.skin, c.part) })),
    { f: B[MIX_SHOT_BEATS] - 2, x: EDIT_BUTTON.x + EDIT_BUTTON.w / 2, y: EDIT_BUTTON.y + EDIT_BUTTON.h / 2 + 6 },
  ];
  const cur = cursorAt(frame, keys, 11);
  const next = MIX_CLICKS[clicked];
  const hovered = next && frame >= clicks[clicked] - 5 ? { skin: next.skin, part: next.part } : null;
  const flash = MIX_CLICKS.map((c, i) => ({ skin: c.skin, part: c.part, k: interpolate(frame - clicks[i], [0, 16], [1, 0], clamp) })).filter(
    (f, i) => frame >= clicks[i] && f.k > 0,
  );
  const editHover = interpolate(frame, [B[MIX_SHOT_BEATS] - 6, B[MIX_SHOT_BEATS] - 1], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: "scale(1.035)" }}>
        <AppPage
          frame={frame}
          slots={SKINS.map((s, i) => ({ pixels: s.pixels, typed: i === 0 ? "" : s.name }))}
          selected={selectionAfter(clicked)}
          hovered={hovered}
          flash={flash}
          merged={mergedAfter(landed)}
          view3D={{ ...view, poses }}
          editHover={editHover}
        />
        {MIX_CLICKS.map((c, i) => {
          const t = frame - clicks[i];
          if (t < 0 || t >= FLIGHT) return null;
          const from = partOnCard(c.skin, c.part);
          const basePart = BASE_OF[c.part] ?? c.part;
          const box = BOXES[basePart];
          const to = projectTexel(basePart, "front", box.w / 2 - 0.5, box.h / 2 - 0.5, viewFull);
          const k = interpolate(t, [0, FLIGHT], [0, 1], { easing: glide, ...clamp });
          const x = from.x + (PREVIEW_WELL.x + to.x - from.x) * k;
          const y = from.y + (PREVIEW_WELL.y + to.y - from.y) * k - Math.sin(k * Math.PI) * 90;
          const s = 1 + Math.sin(k * Math.PI) * 0.3;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: x - from.w / 2,
                top: y - from.h / 2,
                transform: `scale(${s})`,
                filter: "drop-shadow(0 0 16px orange)",
              }}
            >
              <PartFront pixels={SKINS[c.skin].pixels} part={c.part} w={from.w} h={from.h} />
            </div>
          );
        })}
        {clicks.map((c, i) => (
          <ClickRing key={i} x={keys[i + 1].x} y={keys[i + 1].y} t={frame - c} />
        ))}
        <Cursor x={cur.x} y={cur.y} />
      </AbsoluteFill>
      <Headline text="Pick any part." at={B[0]} out={B[2] - 14} />
    </AbsoluteFill>
  );
};
