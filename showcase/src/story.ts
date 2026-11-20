import { Face, FACES, Part, PARTS, Rect, BOXES, faceRect } from "./skins/layout";
import { GOLD, PAINT, SKIN_PIXELS } from "./skins/originals";
import { Pixels, RGBA, clone, floodFill, hex, merge, set } from "./skins/pixels";

/**
 * What happens to the skin across the video, shared by the shots so each
 * one starts where the last left off.
 */

/** Uploading the first skin selects every part from it (useSkinManagement). */
export const FIRST_SELECTION: Partial<Record<Part, number>> = Object.fromEntries(PARTS.map((p) => [p, 0]));

/** MIX: one part per beat, clicked on its source skin's PartSelector. */
export const MIX_CLICKS: { part: Part; skin: number }[] = [
  { part: "Head", skin: 1 },
  { part: "Hat", skin: 1 },
  { part: "Right Arm", skin: 2 },
  { part: "Left Arm", skin: 2 },
  { part: "Right Sleeve", skin: 2 },
  { part: "Left Sleeve", skin: 2 },
  { part: "Right Leg", skin: 3 },
  { part: "Left Leg", skin: 3 },
];

export const selectionAfter = (clicks: number) => {
  const s = { ...FIRST_SELECTION };
  for (const c of MIX_CLICKS.slice(0, clicks)) s[c.part] = c.skin;
  return s;
};

const mergedCache = new Map<number, Pixels>();
/** The live merge after `clicks` part picks (memoised: shots ask every frame). */
export const mergedAfter = (clicks: number) => {
  if (!mergedCache.has(clicks)) mergedCache.set(clicks, merge(SKIN_PIXELS, selectionAfter(clicks)));
  return mergedCache.get(clicks)!;
};
export const MERGED = mergedAfter(MIX_CLICKS.length);

/** A texel on a face, for aiming the cursor in 3D. */
export interface Aim {
  part: Part;
  face: Face;
  lx: number;
  ly: number;
}

export type FillEdit = { kind: "fill"; seed: [number, number]; bounds: Rect; color: RGBA; aim: Aim };
export type Edit = { kind: "paint"; texels: [number, number][]; color: RGBA; aim: Aim } | FillEdit;

const at = (part: Part, face: Face, lx: number, ly: number): [number, number] => {
  const r = faceRect(BOXES[part], face);
  return [r.x + lx, r.y + ly];
};
const pair = (part: Part, face: Face, ly: number): Edit => ({
  kind: "paint",
  texels: [at(part, face, 3, ly), at(part, face, 4, ly)],
  color: PAINT,
  aim: { part, face, lx: 3.5, ly },
});
const dab = (lx: number, ly: number): Edit => ({
  kind: "paint",
  texels: [at("Head", "front", lx, ly), at("Head", "front", lx + 1, ly), at("Head", "front", lx, ly + 1), at("Head", "front", lx + 1, ly + 1)],
  color: PAINT,
  aim: { part: "Head", face: "front", lx: lx + 0.5, ly: ly + 0.5 },
});

/** PAINT, stroke 1: a stripe from the forehead back over the top of the head. */
export const STROKE_FRONT: Edit[] = [pair("Head", "front", 1), pair("Head", "front", 0), ...[7, 6, 5, 4, 3, 2, 1, 0].map((y) => pair("Head", "top", y))];
/** Stroke 2: on down the back of the head. */
export const STROKE_BACK: Edit[] = [0, 1, 2, 3, 4, 5, 6, 7].map((y) => pair("Head", "back", y));
/** Two dabs: magenta eyes. */
export const DABS: Edit[] = [dab(1, 2), dab(5, 2)];
/** The bucket on the face plate. */
export const FACE_FILL: FillEdit = {
  kind: "fill",
  seed: at("Head", "front", 1, 5),
  bounds: faceRect(BOXES.Head, "front"),
  color: GOLD,
  aim: { part: "Head", face: "front", lx: 1, ly: 5 },
};
/** LAYERS: the knight's tabard recoloured on the overlay, front then back. */
export const TABARD_BLUE = hex("#2f6fe0");
export const TABARD_FILLS: FillEdit[] = (["front", "back"] as Face[]).map((face) => ({
  kind: "fill",
  seed: at("Jacket", face, 2, 1),
  bounds: faceRect(BOXES.Jacket, face),
  color: TABARD_BLUE,
  aim: { part: "Jacket", face, lx: 2, ly: 1 },
}));

export const EDITS: Edit[] = [...STROKE_FRONT, ...STROKE_BACK, ...DABS, FACE_FILL, ...TABARD_FILLS];
export const PAINT_EDITS = STROKE_FRONT.length + STROKE_BACK.length + DABS.length + 1;

const editCache = new Map<number, Pixels>();
/** The merged skin after the first `n` edits. */
export const editedAfter = (n: number): Pixels => {
  if (n <= 0) return MERGED;
  if (!editCache.has(n)) {
    const p = clone(editedAfter(n - 1));
    const e = EDITS[n - 1];
    if (e.kind === "paint") e.texels.forEach(([x, y]) => set(p, x, y, e.color));
    else floodFill(p, e.seed[0], e.seed[1], e.color, e.bounds);
    editCache.set(n, p);
  }
  return editCache.get(n)!;
};
export const FINAL = editedAfter(EDITS.length);

export { FACES };
