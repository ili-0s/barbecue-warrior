// Booth idle tracking and player-name entry. Plain TypeScript, no Phaser.

import { PLAYER_NAME_MAX } from '../combat/rules';

// Counts time since the last touch. When it passes the limit the booth
// resets to the home screen.
export class IdleTimer {
  private idleMs = 0;
  private fired = false;

  constructor(readonly limitMs: number) {}

  // Any key or click calls this.
  touch() {
    this.idleMs = 0;
    this.fired = false;
  }

  // Call every frame. Returns true once, on the frame the limit is reached.
  tick(deltaMs: number): boolean {
    if (this.fired) return false;
    this.idleMs += deltaMs;
    if (this.idleMs < this.limitMs) return false;
    this.fired = true;
    return true;
  }

  get remainingMs(): number {
    return Math.max(0, this.limitMs - this.idleMs);
  }
}

// Applies one key press to the name being typed. Letters, numbers, spaces,
// underscores and hyphens are added as typed (up to 20), Backspace removes the
// last one. A name cannot start with a space. Anything else is ignored.
export function applyNameKey(current: string, key: string): string {
  if (key === 'Backspace') return current.slice(0, -1);
  if (!/^[A-Za-z0-9 _-]$/.test(key) || current.length >= PLAYER_NAME_MAX) return current;
  if (key === ' ' && current.length === 0) return current;
  return current + key;
}
