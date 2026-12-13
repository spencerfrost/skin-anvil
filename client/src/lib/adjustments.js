// Whole-part adjustments for the skin editor: matching another part's colors,
// hue/saturation/brightness/contrast, and automatic shading.
import { faceDepth, getFaces, texelsOfFaces } from '../constants/skinFaces';
import {
  hslToRgb,
  oklabToRgb,
  rgbToHsl,
  rgbToOklab,
  shadeColor,
} from './colorShades';
import { getPixel, setPixel } from './paintTools';

export const NEUTRAL_ADJUSTMENTS = {
  matchPart: null, // part whose colors to take on
  matchStrength: 100,
  hue: 0, // degrees, -180 to 180
  saturation: 0, // the rest are percentages, -100 to 100
  brightness: 0,
  contrast: 0,
  light: 0, // 0 to 100
  edges: 0, // 0 to 100
};

// Lightness change of each effect at 100%
const BRIGHTNESS_RANGE = 0.5;
const LIGHT_RANGE = 0.2;
const EDGE_RANGE = 0.2;
const SHADING_HUE_SHIFT = 0.15;
// Colors this close (in OKLab, see toneDistance) are shades of one tone
const SAME_TONE = 0.06;
// Tones further apart than this are unrelated, and matching leaves them alone
const MAX_MATCH_DISTANCE = 0.07;
// Ignores details like eyes when looking for a tone to match
const MIN_TONE_SHARE = 0.05;

const clamp01 = (value) => Math.min(Math.max(value, 0), 1);
const mean = (values) => values.reduce((sum, v) => sum + v, 0) / values.length;

const partTexels = (imageData, part, model) =>
  texelsOfFaces(getFaces(model).filter((face) => face.part === part)).filter(
    ({ x, y }) => getPixel(imageData, x, y)[3] > 0
  );

const toneDistance = (a, b, lightnessWeight) =>
  Math.hypot((a[0] - b[0]) * lightnessWeight, a[1] - b[1], a[2] - b[2]);

const nearestTone = (tones, color, lightnessWeight) =>
  tones.reduce(
    (best, tone) => {
      const distance = toneDistance(tone, color, lightnessWeight);
      return distance < best.distance ? { tone, distance } : best;
    },
    { tone: null, distance: Infinity }
  );

// The main tones of a part (skin, hair, a sleeve...) in OKLab, most common
// first. Each is the average of its shades.
const findTones = (imageData, part, model, minShare = 0) => {
  const groups = new Map(); // rgb -> { color, count }
  const texels = partTexels(imageData, part, model);
  for (const { x, y } of texels) {
    const rgb = getPixel(imageData, x, y).slice(0, 3);
    const group = groups.get(`${rgb}`) ?? { color: rgbToOklab(rgb), count: 0 };
    group.count += 1;
    groups.set(`${rgb}`, group);
  }
  const tones = [];
  for (const group of [...groups.values()].sort((a, b) => b.count - a.count)) {
    const near = tones.find(
      ({ seed }) => toneDistance(seed, group.color, 0.4) < SAME_TONE
    );
    if (near) near.shades.push(group);
    else tones.push({ seed: group.color, shades: [group] });
  }
  return tones
    .map(({ shades }) => {
      const count = shades.reduce((sum, shade) => sum + shade.count, 0);
      const color = [0, 1, 2].map(
        (i) =>
          shades.reduce((sum, shade) => sum + shade.color[i] * shade.count, 0) /
          count
      );
      return { color, count };
    })
    .filter(({ count }) => count >= texels.length * minShare)
    .map(({ color }) => color);
};

// Returns a function moving colors toward the most similar tone of the
// reference. Whole tones move together, so a part keeps its own shading.
const createMatcher = (tones, referenceTones, strength) => {
  const moves = new Map(
    tones.map((tone) => {
      // Lightness counts for little here: pale and dark skin should match
      const { tone: target, distance } = nearestTone(
        referenceTones,
        tone,
        0.15
      );
      return [tone, distance <= MAX_MATCH_DISTANCE ? target : tone];
    })
  );
  return (rgb) => {
    const color = rgbToOklab(rgb);
    const { tone } = nearestTone(tones, color, 0.4);
    const target = moves.get(tone);
    if (target === tone) return rgb;
    return oklabToRgb(
      color.map((value, i) => value + (target[i] - tone[i]) * strength)
    );
  };
};

// Whether a texel sits on a side or lower border of its face, or next to a gap
// in an overlay. Upper borders catch the light, so they don't count.
const isEdge = (imageData, face, x, y) =>
  [
    [x - 1, y],
    [x + 1, y],
    [x, y + 1],
  ].some(
    ([nx, ny]) =>
      nx < face.left ||
      nx >= face.left + face.width ||
      ny >= face.top + face.height ||
      getPixel(imageData, nx, ny)[3] === 0
  );

// Writes the adjusted `parts` of `source` into `output` (both ImageData).
// Parts are measured separately, so each keeps its own contrast center.
export const applyAdjustments = (source, output, { parts, model, values }) => {
  const { matchPart, hue, saturation, brightness, contrast } = values;
  const referenceTones = matchPart
    ? findTones(source, matchPart, model, MIN_TONE_SHARE)
    : [];
  const adjustsHsl = [hue, saturation, brightness, contrast].some(Boolean);

  for (const part of parts) {
    const match =
      referenceTones.length > 0 && part !== matchPart
        ? createMatcher(
            findTones(source, part, model),
            referenceTones,
            values.matchStrength / 100
          )
        : (rgb) => rgb;

    const pixels = getFaces(model)
      .filter((face) => face.part === part)
      .flatMap((face) =>
        texelsOfFaces([face]).map(({ x, y }) => ({ face, x, y }))
      )
      .map((texel) => ({
        ...texel,
        before: getPixel(source, texel.x, texel.y),
      }))
      .filter(({ before }) => before[3] > 0)
      .map((pixel) => ({ ...pixel, rgb: match(pixel.before.slice(0, 3)) }));
    if (pixels.length === 0) continue;

    const middle = mean(pixels.map(({ rgb }) => rgbToHsl(rgb)[2]));
    for (const { face, x, y, before, rgb: matched } of pixels) {
      let rgb = matched;
      if (adjustsHsl) {
        const [h, s, l] = rgbToHsl(rgb);
        rgb = hslToRgb([
          (h + hue + 360) % 360,
          clamp01(s * (1 + saturation / 100)),
          clamp01(
            middle +
              (l - middle) * (1 + contrast / 100) +
              (brightness / 100) * BRIGHTNESS_RANGE
          ),
        ]);
      }
      const light =
        (1 - 2 * faceDepth(face, y)) * (values.light / 100) * LIGHT_RANGE;
      const edge = isEdge(source, face, x, y)
        ? (values.edges / 100) * EDGE_RANGE
        : 0;
      // Dark colors get less, or they would turn solid black
      const scale = Math.min(rgbToHsl(rgb)[2] * 2, 1);
      rgb = shadeColor(rgb, (light - edge) * scale, SHADING_HUE_SHIFT);
      setPixel(output, x, y, [...rgb, before[3]]);
    }
  }
};
