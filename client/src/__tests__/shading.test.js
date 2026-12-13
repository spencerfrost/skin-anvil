import { describe, expect, it } from 'vitest';
import { SHADE_STEPS, textureLevel, TEXTURES } from '../lib/brushTextures';
import {
  buildShadeRamp,
  extractPalette,
  hslToRgb,
  rgbToHsl,
  shadeColor,
} from '../lib/colorShades';

describe('colorShades', () => {
  it('round-trips RGB through HSL', () => {
    for (const rgb of [
      [0, 0, 0],
      [255, 255, 255],
      [59, 130, 246],
      [200, 30, 90],
    ]) {
      expect(hslToRgb(rgbToHsl(rgb))).toEqual(rgb);
    }
  });

  it('builds a dark-to-light ramp around the exact base color', () => {
    const base = [59, 130, 246];
    const ramp = buildShadeRamp(base, { steps: 5, spread: 0.2, hueShift: 0.5 });
    expect(ramp[2]).toEqual(base);
    const lightness = ramp.map((rgb) => rgbToHsl(rgb)[2]);
    expect(lightness).toEqual([...lightness].sort((a, b) => a - b));
  });

  it('shifts green shadows toward blue and highlights toward yellow', () => {
    const green = [40, 160, 40]; // hue 120
    expect(rgbToHsl(shadeColor(green, -0.1, 1))[0]).toBeGreaterThan(125);
    expect(rgbToHsl(shadeColor(green, 0.1, 1))[0]).toBeLessThan(115);
    expect(rgbToHsl(shadeColor(green, 0.1, 0))[0]).toBeCloseTo(120, 0);
  });

  it('extracts common colors, folding in near-duplicates', () => {
    const data = [
      [200, 0, 0, 255],
      [200, 0, 0, 255],
      [205, 5, 0, 255],
      [0, 0, 200, 255],
      [0, 200, 0, 0], // transparent
    ].flat();
    expect(extractPalette({ data })).toEqual([
      [200, 0, 0],
      [0, 0, 200],
    ]);
  });
});

describe('textureLevel', () => {
  it.each(Object.values(TEXTURES))('%s stays in range', (texture) => {
    const levels = new Set();
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const level = textureLevel(texture, x, y, 3, y / 63);
        expect(Number.isInteger(level)).toBe(true);
        expect(level).toBeGreaterThanOrEqual(0);
        expect(level).toBeLessThan(SHADE_STEPS);
        levels.add(level);
      }
    }
    if (texture === TEXTURES.FLAT) expect(levels.size).toBe(1);
    else expect(levels.size).toBeGreaterThanOrEqual(4);
  });
});
