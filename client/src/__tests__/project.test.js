import { describe, expect, it } from 'vitest';
import { skinParts } from '../constants/skinParts';
import {
  commitPaint,
  deleteSkin,
  dropImages,
  EMPTY_PROJECT,
  getImageUrls,
  loadExample,
  selectPart,
  setArmModel,
  setSkin,
} from '../lib/project';

const withSkins = (...skins) =>
  skins.reduce(
    (project, skin, i) => (skin ? setSkin(project, i, skin) : project),
    EMPTY_PROJECT
  );
const paintHead = (project, url = 'data:paint') =>
  commitPaint(project, { url, model: 'slim', changedParts: ['Head'] });

describe('skins and parts', () => {
  it('keeps part choices when the first slot is filled later', () => {
    let project = withSkins(null, 'data:b', 'data:c');
    project = selectPart(project, 'Head', 2);
    project = setSkin(project, 0, 'data:a');
    expect(project.selectedParts).toMatchObject({ Head: 2, Body: 1 });
  });

  it('gives a new skin the parts a deleted one left empty', () => {
    let project = selectPart(withSkins('data:a', 'data:b'), 'Head', 1);
    project = setSkin(deleteSkin(project, 0), 2, 'data:c');
    expect(project.selectedParts.Head).toBe(1);
    expect(
      skinParts
        .filter((part) => part !== 'Head')
        .every((part) => project.selectedParts[part] === 2)
    ).toBe(true);
  });

  it('resets everything once the last skin is deleted', () => {
    const project = setArmModel(paintHead(withSkins('data:a')), 'slim');
    expect(deleteSkin(project, 0)).toEqual(EMPTY_PROJECT);
  });

  it('loads the example over everything', () => {
    const project = loadExample();
    expect(project.skins.every((s) => s.startsWith('data:image/png'))).toBe(
      true
    );
    expect(Object.keys(project.selectedParts).sort()).toEqual(
      [...skinParts].sort()
    );
  });

  it('returns the same project when nothing changes', () => {
    const project = paintHead(withSkins('data:a'));
    expect(setSkin(project, 0, 'data:a')).toBe(project);
    expect(deleteSkin(project, 1)).toBe(project);
    expect(selectPart(project, 'Head', 0)).toBe(project);
    expect(setArmModel(project, null)).toBe(project);
    expect(paintHead(project)).toBe(project);
  });
});

describe('paint', () => {
  it('is removed with its skin, unless another slot has the same one', () => {
    const project = paintHead(withSkins('data:a', 'data:a', 'data:b'));
    const oneCopy = deleteSkin(project, 0);
    expect(oneCopy.paint).toEqual(project.paint);
    expect(deleteSkin(oneCopy, 1).paint).toEqual({});
    expect(setSkin(oneCopy, 1, 'data:c').paint).toEqual({});
  });

  it('stays with its source skin when parts are swapped', () => {
    let project = withSkins('data:a', 'data:b');
    project = commitPaint(project, {
      url: 'data:paint1',
      model: 'slim',
      changedParts: ['Head', 'Body'],
    });
    // Swap the head to skin b, then save without touching it
    project = commitPaint(selectPart(project, 'Head', 1), {
      url: 'data:paint2',
      model: 'default',
      changedParts: ['Body'],
    });
    expect(project.paint).toEqual({
      'data:a': {
        Head: { url: 'data:paint1', model: 'slim' },
        Body: { url: 'data:paint2', model: 'default' },
      },
    });
  });

  it('is dropped from covered parts that match their source', () => {
    const project = commitPaint(withSkins('data:a'), {
      url: 'data:paint',
      model: 'slim',
      changedParts: ['Head', 'Body'],
    });
    const edit = { url: 'data:paint2', model: 'slim', changedParts: [] };
    expect(commitPaint(project, edit).paint).toEqual({});
    expect(
      commitPaint(project, { ...edit, parts: ['Head'] }).paint['data:a']
    ).toEqual({ Body: { url: 'data:paint', model: 'slim' } });
  });
});

describe('images', () => {
  it('lists skins and painted parts', () => {
    expect(getImageUrls(paintHead(withSkins('data:a', 'data:b')))).toEqual([
      'data:a',
      'data:b',
      'data:paint',
    ]);
  });

  it('drops only what could not be read', () => {
    const project = paintHead(
      selectPart(withSkins('data:a', 'data:b'), 'Body', 1)
    );
    expect(dropImages(project, new Set(['data:paint']))).toEqual({
      ...project,
      paint: {},
    });
    const withoutB = dropImages(project, new Set(['data:b']));
    expect(withoutB.skins).toEqual(['data:a', null, null, null]);
    expect(withoutB.selectedParts).toMatchObject({ Head: 0, Body: null });
    expect(withoutB.paint).toEqual(project.paint);
    expect(dropImages(project, new Set())).toEqual(project);
  });
});
