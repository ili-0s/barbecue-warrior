import { describe, expect, it } from 'vitest';
import { MUTE_KEY, MutePref } from './mutePref';
import type { StorageLike } from './LeaderboardService';

function fakeStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

const blockedStorage: StorageLike = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('blocked');
  },
};

describe('MutePref', () => {
  it('starts with sound on when nothing is saved', () => {
    expect(new MutePref(fakeStorage()).isMuted).toBe(false);
  });

  it('saves the choice and a new instance reads it back', () => {
    const storage = fakeStorage();
    const pref = new MutePref(storage);
    expect(pref.toggle()).toBe(true);
    expect(storage.data[MUTE_KEY]).toBe('1');
    expect(new MutePref(storage).isMuted).toBe(true);
    expect(pref.toggle()).toBe(false);
    expect(new MutePref(storage).isMuted).toBe(false);
  });

  it('keeps working in memory when storage is missing', () => {
    const pref = new MutePref(null);
    pref.set(true);
    expect(pref.isMuted).toBe(true);
  });

  it('keeps working in memory when storage throws', () => {
    const pref = new MutePref(blockedStorage);
    expect(pref.isMuted).toBe(false);
    expect(pref.toggle()).toBe(true);
    expect(pref.isMuted).toBe(true);
  });
});
