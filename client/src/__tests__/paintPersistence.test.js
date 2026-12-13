import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePaintEdits } from '../hooks/usePaintEdits';
import { loadSession, saveSession } from '../lib/sessionStore';

const SKINS = ['data:a', 'data:b', null, null];

beforeEach(() => localStorage.clear());

describe('usePaintEdits', () => {
  it('keeps paint with its source skin when parts are swapped', () => {
    const { result, rerender } = renderHook(
      ({ parts }) => usePaintEdits(SKINS, parts),
      { initialProps: { parts: { Head: 0, Body: 0 } } }
    );
    act(() => result.current.savePaint('data:paint1', ['Head', 'Body']));

    // Swap the head to skin b, then save without touching it
    rerender({ parts: { Head: 1, Body: 0 } });
    act(() => result.current.savePaint('data:paint2', ['Body']));

    expect(result.current.paint['data:a']).toEqual({
      Head: 'data:paint1', // still there for when the head is swapped back
      Body: 'data:paint2',
    });
    expect(result.current.hasPaint('data:b')).toBe(false);
  });

  it('drops paint that was removed in the editor', () => {
    const { result } = renderHook(() => usePaintEdits(SKINS, { Head: 0 }));
    act(() => result.current.savePaint('data:paint', ['Head', 'Hat']));
    expect(result.current.hasPaint('data:a')).toBe(true);
    expect(result.current.hasPaint('')).toBe(true); // Hat has no source skin
    act(() => result.current.savePaint('data:paint', []));
    expect(result.current.hasPaint('data:a')).toBe(false);
    expect(result.current.hasPaint('')).toBe(false);
  });
});

describe('sessionStore', () => {
  it('round-trips a session without paint for unloaded skins', () => {
    const paint = { 'data:a': { Head: 'data:p' }, 'data:gone': { Head: 'x' } };
    saveSession({ skins: SKINS, selectedParts: { Head: 0 }, paint });
    expect(loadSession()).toEqual({
      skins: SKINS,
      selectedParts: { Head: 0 },
      paint: { 'data:a': { Head: 'data:p' } },
    });
  });

  it('starts fresh on corrupt data or once every skin is removed', () => {
    const empty = {
      skins: [null, null, null, null],
      selectedParts: {},
      paint: {},
    };
    localStorage.setItem('skin-anvil:session:v1', '{oops');
    expect(loadSession()).toEqual(empty);
    saveSession({ skins: SKINS, selectedParts: {}, paint: {} });
    saveSession(empty);
    expect(localStorage).toHaveLength(0);
  });

  it('survives full storage', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota');
      });
    saveSession({ skins: SKINS, selectedParts: {}, paint: {} });
    expect(warn).toHaveBeenCalled();
    setItem.mockRestore();
    warn.mockRestore();
  });
});
