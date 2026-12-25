// Remembers whether the player turned the sound off. localStorage when it is
// allowed, otherwise memory for this page load. No Phaser in here.

import type { StorageLike } from './LeaderboardService';

export const MUTE_KEY = 'barbecue-warrior.muted.v1';

export class MutePref {
  private muted: boolean;
  private usingMemory: boolean;

  // Pass a fake storage in tests. With no argument it uses window.localStorage.
  constructor(
    private readonly storage: StorageLike | null = MutePref.browserStorage(),
    private readonly key = MUTE_KEY,
  ) {
    this.usingMemory = !storage;
    this.muted = this.read();
  }

  get isMuted(): boolean {
    return this.muted;
  }

  set(muted: boolean) {
    this.muted = muted;
    if (this.usingMemory || !this.storage) return;
    try {
      this.storage.setItem(this.key, muted ? '1' : '0');
    } catch {
      this.usingMemory = true;
    }
  }

  toggle(): boolean {
    this.set(!this.muted);
    return this.muted;
  }

  private read(): boolean {
    if (!this.storage) return false;
    try {
      return this.storage.getItem(this.key) === '1';
    } catch {
      this.usingMemory = true;
      return false;
    }
  }

  private static browserStorage(): StorageLike | null {
    try {
      const storage = window.localStorage;
      const probe = '__bw_probe__';
      storage.setItem(probe, '1');
      storage.removeItem(probe);
      return storage;
    } catch {
      return null;
    }
  }
}
