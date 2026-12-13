// Pure colour math for shading: HSL and OKLab conversion, hue-shifted lighten/darken,
// shade ramps, and palette extraction.

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const rgbToHsl = ([r, g, b]) => {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return [0, 0, l];
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h;
  if (max === rn) h = ((gn - bn) / delta + 6) % 6;
  else if (max === gn) h = (bn - rn) / delta + 2;
  else h = (rn - gn) / delta + 4;
  return [h * 60, s, l];
};

export const hslToRgb = ([h, s, l]) => {
  const a = s * Math.min(l, 1 - l);
  const channel = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * clamp(Math.min(k - 3, 9 - k), -1, 1)));
  };
  return [channel(0), channel(8), channel(4)];
};

// HSV, for the color picker: every hue is at full strength at s = v = 1
export const rgbToHsv = ([r, g, b]) => {
  const v = Math.max(r, g, b) / 255;
  const s = v === 0 ? 0 : 1 - Math.min(r, g, b) / 255 / v;
  return [rgbToHsl([r, g, b])[0], s, v];
};

export const hsvToRgb = ([h, s, v]) => {
  const l = v * (1 - s / 2);
  const range = Math.min(l, 1 - l);
  return hslToRgb([h, range === 0 ? 0 : (v - l) / range, l]);
};

const toLinear = (c) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const toGamma = (c) =>
  c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;

// OKLab is perceptually even, which makes it the space for comparing and
// blending colours of different hues.
export const rgbToOklab = (rgb) => {
  const [r, g, b] = rgb.slice(0, 3).map((c) => toLinear(c / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

// Colours outside sRGB are clipped per channel.
export const oklabToRgb = ([lightness, a, b]) => {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.round(toGamma(clamp(c, 0, 1)) * 255));
};

const COOL_HUE = 250;
const WARM_HUE = 55;
const DEGREES_PER_LIGHTNESS = 120;

// Changes lightness by `amount` (-1..1). `hueShift` (0..1) also rotates the
// hue: shadows toward blue, highlights toward yellow, never past the target.
export const shadeColor = (rgb, amount, hueShift = 0) => {
  if (amount === 0) return rgb.slice(0, 3);
  const [h, s, l] = rgbToHsl(rgb);
  const target = amount < 0 ? COOL_HUE : WARM_HUE;
  const toTarget = ((target - h + 540) % 360) - 180; // shortest way round
  const limit = Math.abs(amount) * DEGREES_PER_LIGHTNESS * hueShift;
  const hue = (h + clamp(toTarget, -limit, limit) + 360) % 360;
  return hslToRgb([hue, s, clamp(l + amount, 0, 1)]);
};

// `steps` shades from dark to light; the middle one is exactly `rgb`.
export const buildShadeRamp = (rgb, { steps = 5, spread, hueShift = 0 }) => {
  const mid = (steps - 1) / 2;
  return Array.from({ length: steps }, (_, i) =>
    shadeColor(rgb, ((i - mid) / mid) * spread, hueShift)
  );
};

// Most-used opaque colours, folding near-duplicates (within `minDistance` on
// every channel) into the more common one so noisy skins stay readable.
export const extractPalette = (
  { data },
  { limit = 16, minDistance = 20 } = {}
) => {
  const counts = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 255) continue;
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const palette = [];
  for (const [key] of [...counts].sort((a, b) => b[1] - a[1])) {
    const rgb = [(key >> 16) & 0xff, (key >> 8) & 0xff, key & 0xff];
    const isNear = palette.some((other) =>
      other.every((c, n) => Math.abs(c - rgb[n]) < minDistance)
    );
    if (!isNear) palette.push(rgb);
    if (palette.length === limit) break;
  }
  return palette;
};
