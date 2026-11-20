import { BOXES, FACES, Face, Part, Rect, TEXTURE_REGIONS, faceRect } from "./layout";

export const SIZE = 64;
export type RGBA = [number, number, number, number];
/** A 64x64 RGBA skin. */
export type Pixels = Uint8ClampedArray;

export const blank = (): Pixels => new Uint8ClampedArray(SIZE * SIZE * 4);
export const clone = (p: Pixels): Pixels => new Uint8ClampedArray(p);

export const hex = (h: string, a = 255): RGBA => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
};

/** Deterministic per-pixel noise in [-1, 1]. */
const noise = (x: number, y: number, seed: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

/** A colour with a little per-pixel brightness variation, like a hand-made skin. */
export const grain = (c: RGBA, x: number, y: number, amount = 0.07, seed = 1): RGBA => {
  const k = 1 + noise(x, y, seed) * amount;
  return [c[0] * k, c[1] * k, c[2] * k, c[3]];
};

export const shade = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, c[3]];

export const get = (p: Pixels, x: number, y: number): RGBA => {
  const i = (y * SIZE + x) * 4;
  return [p[i], p[i + 1], p[i + 2], p[i + 3]];
};

export const set = (p: Pixels, x: number, y: number, c: RGBA) => {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
  const i = (y * SIZE + x) * 4;
  p[i] = c[0];
  p[i + 1] = c[1];
  p[i + 2] = c[2];
  p[i + 3] = c[3];
};

/** Face-local painter: (face, x, y, faceW, faceH) → colour, or null for transparent. */
export type FacePainter = (face: Face, x: number, y: number, w: number, h: number) => RGBA | null;

/** Paints every face of a part's box through `paint`, with grain. */
export const paintPart = (p: Pixels, part: Part, paint: FacePainter, seed = 1) => {
  const box = BOXES[part];
  for (const face of FACES) {
    const r = faceRect(box, face);
    for (let y = 0; y < r.h; y++) {
      for (let x = 0; x < r.w; x++) {
        const c = paint(face, x, y, r.w, r.h);
        if (c) set(p, r.x + x, r.y + y, c[3] === 255 ? grain(c, r.x + x, r.y + y, 0.035, seed) : c);
      }
    }
  }
};

/** Copies a rectangle from `src` into the same place on `dst` (the app's merge is an identity copy). */
export const copyRect = (dst: Pixels, src: Pixels, r: Rect) => {
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) set(dst, x, y, get(src, x, y));
  }
};

/** The app's merge: each part's texture region copied from its chosen skin onto a transparent canvas. */
export const merge = (skins: Pixels[], selected: Partial<Record<Part, number>>): Pixels => {
  const out = blank();
  for (const [part, index] of Object.entries(selected) as [Part, number][]) {
    if (skins[index]) copyRect(out, skins[index], TEXTURE_REGIONS[part]);
  }
  return out;
};

/** 4-connected flood fill (the app's bucket), limited to `bounds`. */
export const floodFill = (p: Pixels, sx: number, sy: number, c: RGBA, bounds: Rect) => {
  const target = get(p, sx, sy);
  const same = (a: RGBA) => a.every((v, i) => Math.abs(v - target[i]) < 24);
  const seen = new Set<number>();
  const stack = [[sx, sy]];
  const filled: [number, number][] = [];
  while (stack.length) {
    const [x, y] = stack.pop()!;
    const k = y * SIZE + x;
    if (seen.has(k)) continue;
    seen.add(k);
    if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.w || y >= bounds.y + bounds.h) continue;
    if (!same(get(p, x, y))) continue;
    filled.push([x, y]);
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  for (const [x, y] of filled) set(p, x, y, grain(c, x, y, 0.05, 9));
  return filled;
};

/** Draws pixels onto a 2D canvas context at 1:1 (callers scale with CSS and image-rendering: pixelated). */
export const toImageData = (p: Pixels) => new ImageData(new Uint8ClampedArray(p), SIZE, SIZE);
