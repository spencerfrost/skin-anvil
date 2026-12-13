import { LAYERS } from './skinLayers';
import { skinTextureRegions } from './skinParts';

// Face-level map of the 64x64 skin texture: every part is a box unwrapped into
// six faces. Mirrors skinview3d's setUVs layout, including the 3px-wide arms
// of slim models. Anything not covered by a face is never rendered.

export const MODELS = { CLASSIC: 'default', SLIM: 'slim' }; // skinview3d ids

const SIZE = 64;

// width/height/depth of each box in texels
const PART_BOXES = {
  Head: [8, 8, 8, LAYERS.INNER],
  Hat: [8, 8, 8, LAYERS.OUTER],
  Body: [8, 12, 4, LAYERS.INNER],
  Jacket: [8, 12, 4, LAYERS.OUTER],
  'Left Arm': [4, 12, 4, LAYERS.INNER],
  'Left Sleeve': [4, 12, 4, LAYERS.OUTER],
  'Right Arm': [4, 12, 4, LAYERS.INNER],
  'Right Sleeve': [4, 12, 4, LAYERS.OUTER],
  'Left Leg': [4, 12, 4, LAYERS.INNER],
  'Left Pant': [4, 12, 4, LAYERS.OUTER],
  'Right Leg': [4, 12, 4, LAYERS.INNER],
  'Right Pant': [4, 12, 4, LAYERS.OUTER],
};

export const isArm = (part) => /Arm|Sleeve/.test(part);

const buildFaceMap = (model) => {
  const faces = new Map(); // "part/side" -> face
  const lookup = new Array(SIZE * SIZE).fill(null);

  for (const [part, [boxW, h, d, layer]] of Object.entries(PART_BOXES)) {
    const w = model === MODELS.SLIM && isArm(part) ? 3 : boxW;
    const { left: u, top: v } = skinTextureRegions[part];
    const rects = {
      top: [u + d, v, w, d],
      bottom: [u + d + w, v, w, d],
      right: [u, v + d, d, h],
      front: [u + d, v + d, w, h],
      left: [u + d + w, v + d, d, h],
      back: [u + 2 * d + w, v + d, w, h],
    };
    for (const [side, [left, top, width, height]] of Object.entries(rects)) {
      const face = { part, side, layer, left, top, width, height };
      faces.set(`${part}/${side}`, face);
      for (let y = top; y < top + height; y++) {
        for (let x = left; x < left + width; x++) lookup[y * SIZE + x] = face;
      }
    }
  }
  return { faces, lookup };
};

const FACE_MAPS = {
  [MODELS.CLASSIC]: buildFaceMap(MODELS.CLASSIC),
  [MODELS.SLIM]: buildFaceMap(MODELS.SLIM),
};

export const getFaces = (model = MODELS.CLASSIC) => [
  ...FACE_MAPS[model].faces.values(),
];

// Returns the (reference-stable) face containing a texel, or null.
export const faceAtPixel = (x, y, model = MODELS.CLASSIC) =>
  x < 0 || y < 0 || x >= SIZE || y >= SIZE
    ? null
    : FACE_MAPS[model].lookup[y * SIZE + x];

// How far down the body surface a texel of `face` sits, 0 (top) to 1 (bottom).
export const faceDepth = (face, y) => {
  if (face.side === 'top') return 0;
  if (face.side === 'bottom') return 1;
  return (y - face.top) / (face.height - 1);
};

export const texelsOfFaces = (faces) =>
  faces.flatMap(({ left, top, width, height }) =>
    Array.from({ length: width * height }, (_, i) => ({
      x: left + (i % width),
      y: top + Math.floor(i / width),
    }))
  );

const swapWords = (text, a, b) =>
  text.replace(new RegExp(`${a}|${b}`), (word) => (word === a ? b : a));

// The same part on the other side of the body; itself for head and torso.
export const mirrorPart = (part) => swapWords(part, 'Left', 'Right');

// Reflects a texel across the character's vertical centre plane: limbs swap
// sides, head/body reflect onto themselves. Null for unused texels.
export const mirrorTexel = (x, y, model = MODELS.CLASSIC) => {
  const face = faceAtPixel(x, y, model);
  if (!face) return null;
  const part = mirrorPart(face.part);
  const side = swapWords(face.side, 'left', 'right');
  const target = FACE_MAPS[model].faces.get(`${part}/${side}`);
  return {
    x: target.left + target.width - 1 - (x - face.left),
    y: target.top + (y - face.top),
  };
};

// The base-arm texels that only exist on classic models: [x, y, w, h].
const CLASSIC_ONLY_STRIPS = [
  [50, 16, 2, 4],
  [54, 20, 2, 12],
  [42, 48, 2, 4],
  [46, 52, 2, 12],
];

// Same rule as skinview-utils' inferModelType (which skinview3d applies on
// load): slim if those strips contain any transparency, or are all solid
// black or all solid white.
export const detectModel = ({ data, width }) => {
  const pixels = CLASSIC_ONLY_STRIPS.flatMap(([left, top, w, h]) =>
    Array.from({ length: w * h }, (_, n) => {
      const i = ((top + Math.floor(n / w)) * width + left + (n % w)) * 4;
      return [data[i], data[i + 1], data[i + 2], data[i + 3]];
    })
  );
  const allChannels = (value) =>
    pixels.every(([r, g, b]) => r === value && g === value && b === value);
  const slim =
    pixels.some(([, , , a]) => a !== 255) || allChannels(0) || allChannels(255);
  return slim ? MODELS.SLIM : MODELS.CLASSIC;
};
