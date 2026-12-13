import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSession, saveSession } from '../lib/sessionStore';

const SKINS = ['data:a', 'data:b', null, null];

beforeEach(() => localStorage.clear());

describe('sessionStore', () => {
  it('round-trips a session without paint for unloaded skins', () => {
    const Head = { url: 'data:p', model: 'slim' };
    const paint = { 'data:a': { Head }, 'data:gone': { Head } };
    const session = { skins: SKINS, selectedParts: { Head: 0 } };
    saveSession({ ...session, paint, armModel: 'slim' });
    expect(loadSession()).toEqual({
      ...session,
      paint: { 'data:a': { Head } },
      armModel: 'slim',
    });
  });

  it('reads paint saved before the arm model was recorded', () => {
    const paint = { 'data:a': { Head: 'data:p' } };
    saveSession({ skins: SKINS, selectedParts: {}, paint });
    expect(loadSession()).toMatchObject({
      paint: { 'data:a': { Head: { url: 'data:p', model: null } } },
      armModel: null,
    });
  });

  it('starts fresh on corrupt data or once every skin is removed', () => {
    const empty = {
      skins: [null, null, null, null],
      selectedParts: {},
      paint: {},
      armModel: null,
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
