import { describe, expect, it } from 'vitest';
import {
  detectModel,
  faceAtPixel,
  getFaces,
  mirrorTexel,
  MODELS,
} from '../constants/skinFaces';
import { partAtPixel } from '../constants/skinLayers';

const makeSkin = (rgba) => ({
  width: 64,
  data: Uint8ClampedArray.from({ length: 64 * 64 * 4 }, (_, i) => rgba[i % 4]),
});

describe('skin faces', () => {
  it.each(Object.values(MODELS))('covers 72 disjoint faces (%s)', (model) => {
    const faces = getFaces(model);
    expect(faces).toHaveLength(72);
    for (const face of faces) {
      for (let y = face.top; y < face.top + face.height; y++) {
        for (let x = face.left; x < face.left + face.width; x++) {
          expect(faceAtPixel(x, y, model)).toBe(face);
          expect(partAtPixel(x, y)).toBe(face.part);
        }
      }
    }
  });

  it('excludes unused corners and classic-only arm texels on slim', () => {
    expect(faceAtPixel(0, 0)).toBeNull();
    expect(faceAtPixel(-1, 8)).toBeNull();
    expect(faceAtPixel(55, 25)).toMatchObject({ side: 'back' });
    expect(faceAtPixel(55, 25, MODELS.SLIM)).toBeNull();
  });

  it.each(Object.values(MODELS))('mirrors reversibly (%s)', (model) => {
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const twin = mirrorTexel(x, y, model);
        if (twin) expect(mirrorTexel(twin.x, twin.y, model)).toEqual({ x, y });
      }
    }
  });

  it('mirrors outer sides to outer sides', () => {
    // Right leg's outer (right) face -> left leg's outer (left) face
    expect(mirrorTexel(0, 20)).toEqual({ x: 27, y: 52 });
  });
});

describe('detectModel', () => {
  it('detects classic, and slim when an arm strip has any transparency', () => {
    const skin = makeSkin([90, 60, 40, 255]);
    expect(detectModel(skin)).toBe(MODELS.CLASSIC);
    skin.data[(25 * 64 + 54) * 4 + 3] = 0;
    expect(detectModel(skin)).toBe(MODELS.SLIM);
  });

  it('treats solid black or white strips as unused', () => {
    expect(detectModel(makeSkin([0, 0, 0, 255]))).toBe(MODELS.SLIM);
    expect(detectModel(makeSkin([255, 255, 255, 255]))).toBe(MODELS.SLIM);
  });
});
