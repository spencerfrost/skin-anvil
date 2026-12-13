import { describe, expect, it } from 'vitest';
import { faceAtPixel, MODELS } from '../constants/skinFaces';
import { applyAdjustments, NEUTRAL_ADJUSTMENTS } from '../lib/adjustments';
import { oklabToRgb, rgbToHsl, rgbToOklab } from '../lib/colorShades';
import { getPixel, setPixel } from '../lib/paintTools';
import { getStamp, STAMPS, stampTexels } from '../lib/stamps';

const model = MODELS.CLASSIC;
const RED = [180, 60, 60, 255];
const BLUE = [60, 80, 180, 255];

// Red head, blue everything else, empty overlay
const createSkin = () => {
  const skin = { width: 64, height: 64, data: new Uint8ClampedArray(16384) };
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const face = faceAtPixel(x, y, model);
      if (face?.layer !== 'inner') continue;
      setPixel(skin, x, y, face.part === 'Head' ? RED : BLUE);
    }
  }
  return skin;
};

const adjusted = (parts, values) => {
  const source = createSkin();
  const output = createSkin();
  applyAdjustments(source, output, {
    parts,
    model,
    values: { ...NEUTRAL_ADJUSTMENTS, ...values },
  });
  return output;
};
const lightness = (skin, x, y) => rgbToHsl(getPixel(skin, x, y))[2];

describe('applyAdjustments', () => {
  it('changes nothing when neutral, or when matching an empty part', () => {
    const { data } = createSkin();
    expect(adjusted(['Head', 'Body'], {}).data).toEqual(data);
    expect(adjusted(['Head'], { matchPart: 'Hat' }).data).toEqual(data);
  });

  it('matches similar tones, ignoring hair and unrelated colors', () => {
    const TAN = [198, 142, 106, 255];
    const HAIR = [74, 46, 26, 255];
    const PALE = [240, 200, 168, 255];
    const source = createSkin();
    const fill = (part, pick) => {
      for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
          const face = faceAtPixel(x, y, model);
          if (face?.part === part) setPixel(source, x, y, pick(face, y));
        }
      }
    };
    // Mostly hair, so an average would come out brown
    fill('Head', (face, y) => (face.side === 'front' && y >= 10 ? TAN : HAIR));
    fill('Right Arm', (_, y) => (y < 25 ? BLUE : PALE)); // sleeve, then skin
    const output = { ...source, data: source.data.slice() };
    applyAdjustments(source, output, {
      parts: ['Right Arm', 'Body'],
      model,
      values: { ...NEUTRAL_ADJUSTMENTS, matchPart: 'Head' },
    });
    getPixel(output, 45, 28).forEach((value, i) =>
      expect(Math.abs(value - TAN[i])).toBeLessThanOrEqual(1)
    );
    expect(getPixel(output, 45, 21)).toEqual(BLUE);
    expect(getPixel(output, 20, 20)).toEqual(BLUE); // body
    expect(getPixel(output, 8, 8)).toEqual(HAIR);
  });

  it('lights from above and darkens edges', () => {
    const lit = adjusted(['Body'], { light: 100 });
    expect(lightness(lit, 23, 20)).toBeGreaterThan(lightness(lit, 23, 31));
    const edged = adjusted(['Body'], { edges: 100 });
    expect(getPixel(edged, 23, 25)).toEqual(BLUE);
    expect(lightness(edged, 20, 25)).toBeLessThan(lightness(edged, 23, 25));
  });

  it('never paints transparent pixels', () => {
    const skin = adjusted(['Hat'], { brightness: 50, light: 100 });
    expect(getPixel(skin, 40, 8)).toEqual([0, 0, 0, 0]);
  });
});

it('round-trips RGB through OKLab', () => {
  for (const rgb of [RED, BLUE, [0, 0, 0], [255, 255, 255]]) {
    expect(oklabToRgb(rgbToOklab(rgb))).toEqual(rgb.slice(0, 3));
  }
});

describe('stampTexels', () => {
  const options = { rgb: RED, model };

  it.each(STAMPS.map((stamp) => [stamp.id, stamp]))(
    '%s has a color for every texel',
    (_, stamp) => {
      const texels = stampTexels(stamp, 23, 25, faceAtPixel(23, 25), options);
      expect(texels.length).toBeGreaterThan(0);
      texels.forEach(({ color }) => expect(color).toHaveLength(3));
    }
  );

  it('clips stamps to the face under the pointer', () => {
    const face = faceAtPixel(8, 8);
    const texels = stampTexels(getStamp('heart'), 8, 8, face, options);
    texels.forEach(({ x, y }) => expect(faceAtPixel(x, y)).toBe(face));
  });

  it('wraps belts around the body, but not over its top', () => {
    const belt = getStamp('belt');
    const texels = stampTexels(belt, 23, 28, faceAtPixel(23, 28), options);
    expect(new Set(texels.map(({ x }) => x)).size).toBe(24);
    expect(stampTexels(belt, 23, 17, faceAtPixel(23, 17), options)).toEqual([]);
  });
});
