// The rules of the brawler, as plain functions. Nothing in this file touches
// Phaser, so every rule can be checked by a unit test (see rules.test.ts).

export interface Point {
  x: number;
  y: number;
}

export interface Attacker extends Point {
  facing: 1 | -1; // 1 looks right, -1 looks left
}

// 2.5D hit test. A strike connects only when the target is in front of the
// attacker, close enough sideways, AND close enough in depth (the lane).
export function inBrawlerReach(attacker: Attacker, target: Point, reach: number, laneTolerance: number): boolean {
  const ahead = (target.x - attacker.x) * attacker.facing;
  if (ahead < 0) return false; // behind the attacker
  return ahead <= reach && Math.abs(attacker.y - target.y) <= laneTolerance;
}

// Average parry reaction time in whole milliseconds, or null with no parries.
export function computeAvgReactionMs(samplesMs: readonly number[]): number | null {
  const valid = samplesMs.filter((ms) => Number.isFinite(ms) && ms >= 0);
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((sum, ms) => sum + ms, 0) / valid.length);
}

// How hard the run is right now: 0 at the start, rising evenly to 1 at the end.
export function waveDifficulty(elapsedMs: number, durationMs: number): number {
  if (!(durationMs > 0) || !Number.isFinite(elapsedMs)) return 0;
  return Math.min(Math.max(elapsedMs / durationMs, 0), 1);
}

// Enemy windups get a little shorter as the difficulty rises.
export function scaleWindupMs(baseMs: number, difficulty: number, speedup: number, minMs: number): number {
  const clamped = Math.min(Math.max(difficulty, 0), 1);
  return Math.max(minMs, Math.round(baseMs * (1 - speedup * clamped)));
}

// Arcade-style initials: exactly three capital letters.
export function isValidInitials(text: string): boolean {
  return /^[A-Z]{3}$/.test(text);
}

// 120000 -> "2:00", 61000 -> "1:01", 0 -> "0:00". Rounds up, so the clock
// only shows 0:00 when the time has really run out.
export function formatTimer(remainingMs: number): string {
  const totalSeconds = Number.isFinite(remainingMs) ? Math.max(0, Math.ceil(remainingMs / 1000)) : 0;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export type PickupPhase = 'fresh' | 'blinking' | 'gone';

// A dropped ingredient lies still, then blinks, then vanishes.
export function pickupPhase(ageMs: number, blinkAfterMs: number, despawnMs: number): PickupPhase {
  if (ageMs >= despawnMs) return 'gone';
  return ageMs >= blinkAfterMs ? 'blinking' : 'fresh';
}

// Health given back by the pickup that brought the total to `collected`.
export function healForPickup(collected: number, healEvery: number, healAmount: number): number {
  if (collected <= 0 || healEvery <= 0) return 0;
  return collected % healEvery === 0 ? healAmount : 0;
}
