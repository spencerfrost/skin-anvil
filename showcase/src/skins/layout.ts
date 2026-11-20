/**
 * The standard 64x64 Minecraft skin layout. Each part is a box unwrapped at
 * (u, v): top and bottom across the first `d` rows, then right, front, left
 * and back side by side.
 */
export interface Box {
  u: number;
  v: number;
  w: number;
  h: number;
  d: number;
}

export type Face = "top" | "bottom" | "right" | "front" | "left" | "back";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const faceRect = ({ u, v, w, h, d }: Box, face: Face): Rect => {
  switch (face) {
    case "top":
      return { x: u + d, y: v, w, h: d };
    case "bottom":
      return { x: u + d + w, y: v, w, h: d };
    case "right":
      return { x: u, y: v + d, w: d, h };
    case "front":
      return { x: u + d, y: v + d, w, h };
    case "left":
      return { x: u + d + w, y: v + d, w: d, h };
    case "back":
      return { x: u + 2 * d + w, y: v + d, w, h };
  }
};

export const FACES: Face[] = ["top", "bottom", "right", "front", "left", "back"];

/** Part names as the app has them (client/src/constants/skinParts.js). */
export type Part =
  | "Head"
  | "Hat"
  | "Body"
  | "Jacket"
  | "Left Arm"
  | "Left Sleeve"
  | "Right Arm"
  | "Right Sleeve"
  | "Left Leg"
  | "Left Pant"
  | "Right Leg"
  | "Right Pant";

export const PARTS: Part[] = [
  "Head",
  "Hat",
  "Body",
  "Jacket",
  "Left Arm",
  "Left Sleeve",
  "Right Arm",
  "Right Sleeve",
  "Left Leg",
  "Left Pant",
  "Right Leg",
  "Right Pant",
];

export const BOXES: Record<Part, Box> = {
  Head: { u: 0, v: 0, w: 8, h: 8, d: 8 },
  Hat: { u: 32, v: 0, w: 8, h: 8, d: 8 },
  Body: { u: 16, v: 16, w: 8, h: 12, d: 4 },
  Jacket: { u: 16, v: 32, w: 8, h: 12, d: 4 },
  "Right Arm": { u: 40, v: 16, w: 4, h: 12, d: 4 },
  "Right Sleeve": { u: 40, v: 32, w: 4, h: 12, d: 4 },
  "Left Arm": { u: 32, v: 48, w: 4, h: 12, d: 4 },
  "Left Sleeve": { u: 48, v: 48, w: 4, h: 12, d: 4 },
  "Right Leg": { u: 0, v: 16, w: 4, h: 12, d: 4 },
  "Right Pant": { u: 0, v: 32, w: 4, h: 12, d: 4 },
  "Left Leg": { u: 16, v: 48, w: 4, h: 12, d: 4 },
  "Left Pant": { u: 0, v: 48, w: 4, h: 12, d: 4 },
};

/** The rectangles the app's merge copies per part (skinTextureRegions). */
export const TEXTURE_REGIONS: Record<Part, Rect> = {
  Head: { x: 0, y: 0, w: 32, h: 16 },
  Hat: { x: 32, y: 0, w: 32, h: 16 },
  Body: { x: 16, y: 16, w: 24, h: 16 },
  Jacket: { x: 16, y: 32, w: 24, h: 16 },
  "Left Arm": { x: 32, y: 48, w: 16, h: 16 },
  "Left Sleeve": { x: 48, y: 48, w: 16, h: 16 },
  "Right Arm": { x: 40, y: 16, w: 16, h: 16 },
  "Right Sleeve": { x: 40, y: 32, w: 16, h: 16 },
  "Left Leg": { x: 16, y: 48, w: 16, h: 16 },
  "Left Pant": { x: 0, y: 48, w: 16, h: 16 },
  "Right Leg": { x: 0, y: 16, w: 16, h: 16 },
  "Right Pant": { x: 0, y: 32, w: 16, h: 16 },
};

export const OVERLAY_PARTS: Part[] = ["Hat", "Jacket", "Left Sleeve", "Right Sleeve", "Left Pant", "Right Pant"];
export const isOverlay = (p: Part) => OVERLAY_PARTS.includes(p);

/** The base part an overlay sits on. */
export const BASE_OF: Partial<Record<Part, Part>> = {
  Hat: "Head",
  Jacket: "Body",
  "Left Sleeve": "Left Arm",
  "Right Sleeve": "Right Arm",
  "Left Pant": "Left Leg",
  "Right Pant": "Right Leg",
};
