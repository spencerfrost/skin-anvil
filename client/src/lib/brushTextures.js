// Procedural brush textures. Each maps a texel to one of SHADE_STEPS shades.
// Shades depend only on position and seed, so dragging back over a pixel never
// flickers and separate strokes join up seamlessly.

export const SHADE_STEPS = 5;
const MID = 2;
const LAST = SHADE_STEPS - 1;

export const TEXTURES = {
  FLAT: 'flat',
  SPECKLE: 'speckle',
  WEAVE: 'weave',
  STRANDS: 'strands',
  PATCHES: 'patches',
  FADE: 'fade',
};

// Integer hash -> [0, 1)
const random = (x, y, seed) => {
  let h =
    Math.imul(x + 1, 374761393) ^
    Math.imul(y + 1, 668265263) ^
    Math.imul(seed + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

const clampLevel = (level) => Math.min(Math.max(level, 0), LAST);

const PATCH_SIZE = 3;
const smoothNoise = (x, y, seed) => {
  const gx = Math.floor(x / PATCH_SIZE);
  const gy = Math.floor(y / PATCH_SIZE);
  const fx = x / PATCH_SIZE - gx;
  const fy = y / PATCH_SIZE - gy;
  const mix = (a, b, t) => a + (b - a) * t;
  return mix(
    mix(random(gx, gy, seed), random(gx + 1, gy, seed), fx),
    mix(random(gx, gy + 1, seed), random(gx + 1, gy + 1, seed), fx),
    fy
  );
};

const BAYER_2X2 = [
  [0.125, 0.625],
  [0.875, 0.375],
];

const LEVELS = {
  [TEXTURES.FLAT]: () => MID,

  // Mostly the base colour, with occasional extremes
  [TEXTURES.SPECKLE]: (x, y, seed) =>
    Math.floor(
      ((random(x, y, seed) + random(x, y, seed + 101)) / 2) * SHADE_STEPS
    ),

  // Diagonal twill with a few stray threads
  [TEXTURES.WEAVE]: (x, y, seed) => {
    const thread = [1, 2, 3, 2][(x + y) % 4];
    const stray = random(x, y, seed);
    if (stray < 0.1) return thread - 1;
    return stray > 0.9 ? thread + 1 : thread;
  },

  // Vertical runs of 3-5px, offset per column
  [TEXTURES.STRANDS]: (x, y, seed) => {
    const length = 3 + Math.floor(random(x, 0, seed) * 3);
    const offset = Math.floor(random(x, 1, seed) * length);
    const run = Math.floor((y + offset) / length);
    return Math.floor(random(x, run + 2, seed) * SHADE_STEPS);
  },

  // Soft blobs; stretched because interpolated noise rarely hits its extremes
  [TEXTURES.PATCHES]: (x, y, seed) =>
    Math.floor(((smoothNoise(x, y, seed) - 0.5) * 1.5 + 0.5) * SHADE_STEPS),

  // Dithered light-to-dark gradient down the face
  [TEXTURES.FADE]: (x, y, seed, depth) =>
    Math.floor((1 - depth) * LAST + BAYER_2X2[y % 2][x % 2]),
};

// `depth` is how far down the body surface the texel sits, 0 (top) to 1.
export const textureLevel = (texture, x, y, seed = 0, depth = 0.5) =>
  clampLevel(LEVELS[texture](x, y, seed, depth));
