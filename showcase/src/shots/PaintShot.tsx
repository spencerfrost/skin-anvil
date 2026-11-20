import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BeatFrames, evenBeats } from "../beats";
import { AppPage, EDIT_BUTTON } from "../components/AppPage";
import { Key, cursorAt, pressAt } from "../components/cursorPath";
import { EditorModal, MODAL, OVERLAY_BTN, Tool, VIEW3D, gridTexel, toolButtonAt } from "../components/EditorModal";
import { Headline } from "../components/Headline";
import { ClickRing, Cursor } from "../components/McUI";
import { Skin3DProps, projectTexel } from "../components/Skin3D";
import { PAINT, SKINS } from "../skins/originals";
import { Aim, DABS, Edit, FACE_FILL, MERGED, STROKE_BACK, STROKE_FRONT, editedAfter } from "../story";
import { MOVE, clamp, glide } from "../theme";
import { walkView } from "./LoadShot";

/**
 * PAINT (the climax, on the song's second phrase): Paint / Edit opens the
 * editor, and the cursor paints straight onto the 3D model: a stripe up the
 * forehead and over the top, then down the back, two beats each, then two
 * dabs for eyes. On Base Layer the editor hides the overlay on the model,
 * as the app does, so the brush lands on what you see. The 2D grid
 * fills in live beside it. The bucket floods the face plate gold, and the
 * model pulls back and spins.
 */
export const PAINT_SHOT_BEATS = 16;

export type View = Pick<Skin3DProps, "yaw" | "pitch" | "zoom" | "center">;
/** Looking down at the front of the head, round the back, face on, then the whole model. */
const TOP: View = { yaw: 0.35, pitch: 0.8, zoom: 3, center: [0, 8.5] };
const BACK: View = { yaw: Math.PI + 0.35, pitch: 0.55, zoom: 3, center: [0, 10] };
const FACE: View = { yaw: Math.PI * 2 - 0.25, pitch: 0.1, zoom: 3.2, center: [0, 12] };
export const FULL: View = { yaw: Math.PI * 4 - 0.25, pitch: 0.12, zoom: 1.35, center: [0, 0] };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const blendView = (a: View, b: View, k: number): View => ({
  yaw: lerp(a.yaw!, b.yaw!, k),
  pitch: lerp(a.pitch!, b.pitch!, k),
  zoom: lerp(a.zoom!, b.zoom!, k),
  center: [lerp(a.center![0], b.center![0], k), lerp(a.center![1], b.center![1], k)],
});

/** Screen point of an edit's aim on the 3D viewport. */
export const aimOnModel = (aim: Aim, view: View) => {
  const p = projectTexel(aim.part, aim.face, aim.lx, aim.ly, { ...view, width: VIEW3D.w, height: VIEW3D.h });
  return { x: VIEW3D.x + p.x, y: VIEW3D.y + p.y };
};

export const PaintShot: React.FC<{ beats?: BeatFrames; t0?: number }> = ({ beats = evenBeats(), t0 = 0 }) => {
  const frame = useCurrentFrame();
  const B = beats;

  // Each stroke gets two beats; the model turns between them, landing as the next one starts.
  const FRONT_FROM = B[4];
  const FRONT_TO = B[6] - 8;
  const BACK_FROM = B[6] + 4;
  const BACK_TO = B[8] - 8;
  const k1 = interpolate(frame, [FRONT_TO + 1, BACK_FROM], [0, 1], { ...clamp, easing: glide });
  const k2 = interpolate(frame, [BACK_TO + 1, B[9] - 4], [0, 1], { ...clamp, easing: glide });
  const k3 = interpolate(frame, [B[13], B[16] - 2], [0, 1], { ...clamp, easing: glide });
  const view = blendView(blendView(blendView(TOP, BACK, k1), FACE, k2), FULL, k3);

  // Edits done by this frame: two strokes dragged across their beats, two dabs, one fill.
  const stroke = (edits: Edit[], from: number, to: number) => interpolate(frame, [from, to], [0, edits.length], clamp);
  const p1 = stroke(STROKE_FRONT, FRONT_FROM, FRONT_TO);
  const p2 = stroke(STROKE_BACK, BACK_FROM, BACK_TO);
  const done =
    (frame >= FRONT_FROM ? Math.min(STROKE_FRONT.length, Math.floor(p1) + 1) : 0) +
    (frame >= BACK_FROM ? Math.min(STROKE_BACK.length, Math.floor(p2) + 1) : 0) +
    (frame >= B[9] ? 1 : 0) +
    (frame >= B[10] ? 1 : 0) +
    (frame >= B[12] ? 1 : 0);
  const pixels = editedAfter(done);

  // The cursor rides the stroke on the model, so it follows the turn.
  const along = (edits: Edit[], p: number) => {
    const i = Math.min(edits.length - 1, Math.floor(p));
    const a = aimOnModel(edits[i].aim, view);
    const b = aimOnModel(edits[Math.min(edits.length - 1, i + 1)].aim, view);
    const f = Math.min(1, p - i);
    return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
  };
  const bucket = { x: toolButtonAt(2).x + 34, y: toolButtonAt(2).y + 38 };
  const fillAt = gridTexel(...FACE_FILL.seed);
  const overlayBtn = { x: OVERLAY_BTN.x + OVERLAY_BTN.w / 2, y: OVERLAY_BTN.y + 40 };
  const editBtn = { x: EDIT_BUTTON.x + EDIT_BUTTON.w / 2, y: EDIT_BUTTON.y + EDIT_BUTTON.h / 2 + 6 };
  let cur: { x: number; y: number };
  if (frame < FRONT_FROM) {
    cur = cursorAt(frame, [{ f: 0, ...editBtn }, { f: 20, x: 1100, y: 640 }, { f: FRONT_FROM, ...aimOnModel(STROKE_FRONT[0].aim, TOP) }], 16);
  } else if (frame < BACK_FROM) {
    cur = frame <= FRONT_TO ? along(STROKE_FRONT, p1) : aimOnModel(STROKE_BACK[0].aim, view);
  } else if (frame < BACK_TO) {
    cur = along(STROKE_BACK, p2);
  } else {
    const keys: Key[] = [
      { f: BACK_TO, ...aimOnModel(STROKE_BACK[STROKE_BACK.length - 1].aim, BACK) },
      { f: B[9], ...aimOnModel(DABS[0].aim, FACE) },
      { f: B[10], ...aimOnModel(DABS[1].aim, FACE) },
      { f: B[11] - 1, ...bucket },
      { f: B[12], ...fillAt },
      { f: B[16] - 2, ...overlayBtn },
    ];
    cur = cursorAt(frame, keys, 14);
  }

  const tool: Tool = frame >= B[11] ? "bucket" : "pencil";

  // The modal grows out of the Paint / Edit button.
  const open = interpolate(frame, [1, 1 + MOVE + 4], [0, 1], { ...clamp, easing: glide });
  const bx = EDIT_BUTTON.x + EDIT_BUTTON.w / 2;
  const by = EDIT_BUTTON.y + EDIT_BUTTON.h / 2;
  const s0 = EDIT_BUTTON.w / MODAL.w;
  const sx = lerp(bx - (MODAL.w * s0) / 2, MODAL.x, open);
  const sy = lerp(by - (MODAL.h * s0) / 2, MODAL.y, open);
  const sc = lerp(s0, 1, open);

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${1.035 + open * 0.05})` }}>
        <AppPage
          frame={frame}
          slots={SKINS.map((s, i) => ({ pixels: s.pixels, typed: i === 0 ? "" : s.name }))}
          selected={{}}
          merged={open < 1 ? MERGED : null}
          view3D={walkView(frame + t0)}
          editPress={pressAt(frame, 0)}
          editHover={1}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `rgba(0,0,0,${0.7 * open})` }} />
      <div style={{ position: "absolute", left: sx, top: sy, width: MODAL.w, height: MODAL.h, transform: `scale(${sc})`, transformOrigin: "0 0", opacity: Math.min(1, open * 3) }}>
        <EditorModal
          pixels={pixels}
          tool={tool}
          paint={PAINT}
          layer="inner"
          canUndo={done > 0}
          view3D={{ ...view, walk: 0, swing: 0, showOverlay: false }}
          press={{ bucket: pressAt(frame, B[11] - 1) }}
        />
      </div>
      {[
        { f: B[9], ...aimOnModel(DABS[0].aim, FACE) },
        { f: B[10], ...aimOnModel(DABS[1].aim, FACE) },
        { f: B[11] - 1, ...bucket },
        { f: B[12], ...fillAt },
      ].map((c, i) => (
        <ClickRing key={i} x={c.x} y={c.y} t={frame - c.f} />
      ))}
      <Cursor x={cur.x} y={cur.y} />
      <Headline text="Paint right on the model." at={B[1]} out={B[3] - 10} size={100} />
    </AbsoluteFill>
  );
};
