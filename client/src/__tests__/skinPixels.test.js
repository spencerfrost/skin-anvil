import { describe, expect, it } from 'vitest';
import { detectModel, getFaces, MODELS } from '../constants/skinFaces';
import {
  chooseModel,
  convertLegacySkin,
  getSkinScale,
  mergeParts,
} from '../lib/skinPixels';

const { CLASSIC, SLIM } = MODELS;

// A skin with every rendered texel set to [x, y, 0, 255]
const makeSkin = (model) => {
  const data = new Uint8ClampedArray(64 * 64 * 4);
  for (const { left, top, width, height } of getFaces(model)) {
    for (let y = top; y < top + height; y++) {
      for (let x = left; x < left + width; x++) {
        data.set([x, y, 0, 255], (y * 64 + x) * 4);
      }
    }
  }
  return data;
};
const texel = (data, x, y) => [
  ...data.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 4),
];
const rowX = (data, left, width, y) =>
  Array.from({ length: width }, (_, i) => texel(data, left + i, y)[0]);

const classic = makeSkin(CLASSIC);
const slim = makeSkin(SLIM);

describe('getSkinScale', () => {
  it('accepts standard, legacy, and HD skins only', () => {
    expect(getSkinScale({ width: 64, height: 64 })).toBe(1);
    expect(getSkinScale({ width: 64, height: 32 })).toBe(1);
    expect(getSkinScale({ width: 128, height: 128 })).toBe(2);
    for (const [width, height] of [
      [32, 32],
      [100, 100],
      [64, 48],
      [1920, 1080],
    ]) {
      expect(() => getSkinScale({ width, height })).toThrow(/Not a Minecraft/);
    }
  });
});

describe('convertLegacySkin', () => {
  const legacy = classic.slice().fill(0, 64 * 32 * 4);

  it('mirrors the right limbs onto the left', () => {
    const result = convertLegacySkin(legacy);
    // Fronts: left arm at 36,52 from right arm at 44,20
    expect(rowX(result, 36, 4, 52)).toEqual([47, 46, 45, 44]);
    expect(rowX(result, 20, 4, 52)).toEqual([7, 6, 5, 4]);
    // The outer side of the right arm becomes the outer side of the left
    expect(rowX(result, 40, 4, 52)).toEqual([43, 42, 41, 40]);
    expect(detectModel({ data: result, width: 64 })).toBe(CLASSIC);
  });

  it('drops the hat only if it has no transparency', () => {
    expect(texel(convertLegacySkin(legacy), 40, 8)[3]).toBe(255);
    const opaque = legacy.slice();
    for (let i = 3; i < 64 * 32 * 4; i += 4) opaque[i] = 255;
    expect(texel(convertLegacySkin(opaque), 40, 8)[3]).toBe(0);
  });
});

describe('merging arm models', () => {
  it('is slim only if every arm source is slim', () => {
    expect(chooseModel([slim, slim])).toBe(SLIM);
    expect(chooseModel([slim, classic])).toBe(CLASSIC);
    expect(chooseModel([])).toBe(CLASSIC);
  });

  const arms = [
    { part: 'Right Arm', data: slim },
    { part: 'Left Arm', data: classic },
  ];

  it('widens slim arms for a classic skin', () => {
    const result = mergeParts(arms, CLASSIC);
    expect(rowX(result, 44, 4, 20)).toEqual([44, 45, 45, 46]); // front
    expect(rowX(result, 48, 4, 20)).toEqual([47, 48, 49, 50]); // side moves
    expect(rowX(result, 52, 4, 20)).toEqual([51, 52, 52, 53]); // back
    expect(detectModel({ data: result, width: 64 })).toBe(CLASSIC);
  });

  it('narrows classic arms for a slim skin, keeping both edges', () => {
    const result = mergeParts(arms, SLIM);
    expect(rowX(result, 36, 3, 52)).toEqual([36, 38, 39]); // front
    expect(rowX(result, 39, 4, 52)).toEqual([40, 41, 42, 43]);
    expect(texel(result, 46, 52)[3]).toBe(0); // unused by slim arms
    expect(detectModel({ data: result, width: 64 })).toBe(SLIM);
  });

  it('uses the recorded model of painted parts over detection', () => {
    const painted = { part: 'Right Arm', data: slim, model: CLASSIC };
    const result = mergeParts([painted], CLASSIC);
    expect(rowX(result, 44, 4, 20)).toEqual([44, 45, 46, 47]);
  });
});
