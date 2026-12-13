import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { skinParts } from '../constants/skinParts';
import { useSkinManagement } from '../hooks/useSkinManagement';

beforeEach(() => localStorage.clear());

describe('useSkinManagement', () => {
  it('keeps part choices when the first slot is filled later', () => {
    const { result } = renderHook(() => useSkinManagement());
    act(() => result.current.handleSkinUpload(1, 'data:b'));
    act(() => result.current.handleSkinUpload(2, 'data:c'));
    act(() => result.current.handlePartSelection('Head', 2));
    act(() => result.current.handleSkinUpload(0, 'data:a'));

    expect(result.current.selectedParts).toMatchObject({ Head: 2, Body: 1 });
  });

  it('gives a new skin the parts a deleted one left empty', () => {
    const { result } = renderHook(() => useSkinManagement());
    act(() => result.current.handleSkinUpload(0, 'data:a'));
    act(() => result.current.handleSkinUpload(1, 'data:b'));
    act(() => result.current.handlePartSelection('Head', 1));
    act(() => result.current.handleSkinDelete(0));
    act(() => result.current.handleSkinUpload(2, 'data:c'));

    const { selectedParts } = result.current;
    expect(selectedParts.Head).toBe(1);
    expect(
      skinParts.filter((p) => p !== 'Head').every((p) => selectedParts[p] === 2)
    ).toBe(true);
  });

  it('forgets the arm width once every skin is removed', () => {
    const { result } = renderHook(() => useSkinManagement());
    act(() => result.current.handleSkinUpload(0, 'data:a'));
    act(() => result.current.setArmModel('slim'));
    act(() => result.current.handleSkinDelete(0));
    expect(result.current.armModel).toBeNull();
  });
});
