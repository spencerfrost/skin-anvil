import { afterEach, describe, expect, it, vi } from 'vitest';
import { getFaces, MODELS } from '../constants/skinFaces';
import { cachePixels, keepOnly } from '../lib/imageCache';
import { mergeProject } from '../lib/mergeProject';
import {
  commitPaint,
  EMPTY_PROJECT,
  selectPart,
  setArmModel,
  setSkin,
} from '../lib/project';
import { pixelsToUrl } from '../lib/skinPixels';

// jsdom has no canvas, so look at the pixels instead of the PNG
vi.mock('../lib/skinPixels', async (importOriginal) => ({
  ...(await importOriginal()),
  pixelsToUrl: vi.fn(),
}));

const { CLASSIC, SLIM } = MODELS;

// Caches a skin whose rendered texels are all [red, 0, 0, 255]
const addImage = (url, red, model = CLASSIC) => {
  const data = new Uint8ClampedArray(64 * 64 * 4);
  for (const { left, top, width, height } of getFaces(model)) {
    for (let y = top; y < top + height; y++) {
      for (let x = left; x < left + width; x++) {
        data.set([red, 0, 0, 255], (y * 64 + x) * 4);
      }
    }
  }
  cachePixels(url, data);
};
const redAt = (x, y) => pixelsToUrl.mock.lastCall[0][(y * 64 + x) * 4];
const HEAD = [8, 8];
const BODY = [20, 20];

const makeProject = () => {
  addImage('data:a', 10);
  addImage('data:b', 20, SLIM);
  addImage('data:paint', 30);
  const project = setSkin(setSkin(EMPTY_PROJECT, 0, 'data:a'), 1, 'data:b');
  return selectPart(project, 'Body', 1);
};

afterEach(() => keepOnly([]));

describe('mergeProject', () => {
  it('has no result until a part has a skin', () => {
    expect(mergeProject(EMPTY_PROJECT)).toEqual({
      url: null,
      pixels: null,
      model: null,
    });
  });

  it('merges right away, with or without paint', () => {
    const project = commitPaint(makeProject(), {
      url: 'data:paint',
      model: CLASSIC,
      changedParts: ['Head'],
    });
    mergeProject(project);
    expect([redAt(...HEAD), redAt(...BODY)]).toEqual([30, 20]);
    mergeProject(project, { withPaint: false });
    expect([redAt(...HEAD), redAt(...BODY)]).toEqual([10, 20]);
  });

  it('is slim only if every arm is, unless the user chose', () => {
    let project = selectPart(makeProject(), 'Left Arm', 1);
    expect(mergeProject(project).model).toBe(CLASSIC);
    expect(mergeProject(setArmModel(project, SLIM)).model).toBe(SLIM);
    for (const part of ['Right Arm', 'Left Sleeve', 'Right Sleeve']) {
      project = selectPart(project, part, 1);
    }
    expect(mergeProject(project).model).toBe(SLIM);
  });

  it('fails on an image that was never cached', () => {
    const project = setSkin(EMPTY_PROJECT, 0, 'data:unknown');
    expect(() => mergeProject(project)).toThrow('not loaded');
  });
});
