// Booth idle tracking and arcade initials entry. Plain TypeScript, no Phaser.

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

export const INITIALS_LENGTH = 3;

// Applies one key press to the initials being typed. Letters are added in
// capitals up to 3, Backspace removes the last one. Anything else is ignored.
export function applyInitialsKey(current: string, key: string): string {
  if (key === 'Backspace') return current.slice(0, -1);
  if (/^[a-zA-Z]$/.test(key) && current.length < INITIALS_LENGTH) return current + key.toUpperCase();
  return current;
}
