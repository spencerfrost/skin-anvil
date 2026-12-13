// Pure colour math for shading: HSL conversion, hue-shifted lighten/darken,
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
