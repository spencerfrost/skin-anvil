import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useProject } from '../hooks/useProject';
import { getPixels, keepOnly } from '../lib/imageCache';
import { loadImage } from '../lib/loadImage';
import { loadSession, saveSession } from '../lib/sessionStore';

vi.mock('../lib/loadImage', () => ({ loadImage: vi.fn() }));
vi.mock('../lib/skinPixels', () => ({
  readSkinPixels: (img) => [img],
  diffParts: ([a], [b]) => (a === b ? [] : ['Body']),
}));
vi.mock('../lib/mergeProject', () => ({
  mergeProject: (_, { withPaint = true } = {}) => ({
    url: withPaint ? 'data:merged' : 'data:original',
    model: 'slim',
  }),
}));

const SAVED = {
  skins: ['data:a', 'data:b', null, null],
  selectedParts: { Head: 0, Body: 1 },
  paint: { 'data:a': { Head: { url: 'data:paint', model: 'slim' } } },
  armModel: 'slim',
};

const renderProject = async () => {
  let hook;
  await act(async () => {
    hook = renderHook(() => useProject());
  });
  return hook.result;
};

beforeEach(() => {
  localStorage.clear();
  keepOnly([]);
  loadImage.mockImplementation(async (url) => url);
});

describe('useProject', () => {
  it('leaves the saved session alone until it has loaded', async () => {
    saveSession(SAVED);
    let finish;
    const gate = new Promise((resolve) => (finish = resolve));
    loadImage.mockImplementation(() => gate);
    const result = await renderProject();
    expect(result.current.isLoading).toBe(true);
    expect(loadSession()).toEqual(SAVED);

    await act(async () => finish('image'));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.project).toEqual(SAVED);
    expect(result.current.canUndo).toBe(false);
    expect(loadSession()).toEqual(SAVED);
  });

  it('skips saved images that cannot be read', async () => {
    saveSession(SAVED);
    loadImage.mockImplementation(async (url) => {
      if (url === 'data:b') throw new Error('broken');
      return url;
    });
    const { project } = (await renderProject()).current;
    expect(project.skins).toEqual(['data:a', null, null, null]);
    expect(project.paint).toEqual(SAVED.paint);
  });

  it('brings back a deleted skin with its parts and paint', async () => {
    saveSession(SAVED);
    const result = await renderProject();
    act(() => result.current.deleteSkin(0));
    expect(result.current.project.paint).toEqual({});
    act(() => result.current.undo());
    expect(result.current.project).toEqual(SAVED);
    expect(getPixels('data:paint')).toEqual(['data:paint']);
    expect(loadSession()).toEqual(SAVED);
  });

  it('forgets images that can no longer be reached', async () => {
    const result = await renderProject();
    await act(() => result.current.setSkin(0, 'data:old'));
    act(() => result.current.undo());
    expect(getPixels('data:old')).toEqual(['data:old']); // redo needs it
    await act(() => result.current.setSkin(0, 'data:new'));
    expect(() => getPixels('data:old')).toThrow();
  });

  it('replaces the latest paint step when asked', async () => {
    saveSession(SAVED);
    const result = await renderProject();
    const commit = (url, changedParts, options) =>
      act(() =>
        result.current.commitPaint(
          { url, pixels: [url], model: 'slim', parts: ['Head'], changedParts },
          options
        )
      );
    const headUrl = () => result.current.project.paint['data:a'].Head.url;
    commit('data:1', ['Head']);
    commit('data:2', ['Head'], { replace: true });
    expect(headUrl()).toBe('data:2');
    expect(getPixels('data:2')).toEqual(['data:2']);
    act(() => result.current.undo());
    expect(headUrl()).toBe('data:paint');
    expect(result.current.canUndo).toBe(false);
  });

  const DRAFT_KEY = 'skin-anvil:draft:v1';
  const leaveDraft = (originalUrl) =>
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ originalUrl, dataUrl: 'data:draft' })
    );

  it('imports a draft left by an older version as one undo step', async () => {
    saveSession(SAVED);
    leaveDraft('data:original');
    const result = await renderProject();
    const { paint } = result.current.project;
    expect(paint['data:b'].Body).toEqual({ url: 'data:draft', model: 'slim' });
    expect(paint['data:a']).toEqual(SAVED.paint['data:a']);
    expect(loadSession().paint).toEqual(paint);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    act(() => result.current.undo());
    expect(result.current.project).toEqual(SAVED);
  });

  it('deletes a draft that was painted on another skin', async () => {
    saveSession(SAVED);
    leaveDraft('data:other');
    const result = await renderProject();
    expect(result.current.project).toEqual(SAVED);
    expect(result.current.canUndo).toBe(false);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it('rejects an unreadable skin and changes nothing', async () => {
    const result = await renderProject();
    loadImage.mockRejectedValue(new Error('broken'));
    await expect(result.current.setSkin(0, 'data:bad')).rejects.toThrow();
    expect(result.current.project.skins[0]).toBeNull();
    expect(result.current.canUndo).toBe(false);
  });
});
