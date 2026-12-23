// When and how many enemies to spawn. Plain functions, no Phaser, so they can
// be unit tested. The scene feeds in the numbers and acts on the answers.

export interface SpawnRules {
  advancePx: number; // spawn once the player walked this far past the last spawn...
  intervalMs: number; // ...or this long after the last spawn, even if enemies are alive
  emptyDelayMs: number; // with nobody alive, the next wave comes after this short pause
  maxAlive: number; // never more than this many enemies at once
}

export interface SpawnState {
  playerX: number;
  lastSpawnX: number; // where the player stood at the last spawn
  nowMs: number;
  lastSpawnAtMs: number;
  aliveCount: number;
}

// Holding right does not help: the timer spawns enemies anyway. Standing still
// does not help either. The alive cap keeps the crowd readable.
export function shouldSpawnWave(state: SpawnState, rules: SpawnRules): boolean {
  if (state.aliveCount >= rules.maxAlive) return false;
  const sinceMs = state.nowMs - state.lastSpawnAtMs;
  if (state.playerX - state.lastSpawnX >= rules.advancePx) return true;
  if (sinceMs >= rules.intervalMs) return true;
  return state.aliveCount === 0 && sinceMs >= rules.emptyDelayMs;
}

// How many to spawn now: the wished-for size, trimmed to fit under the cap.
export function spawnCount(wanted: number, aliveCount: number, maxAlive: number): number {
  return Math.max(0, Math.min(wanted, maxAlive - aliveCount));
}

// True for an enemy that has been left behind the camera.
export function isBehindCamera(x: number, scrollX: number, marginPx: number): boolean {
  return x < scrollX - marginPx;
}

// Where a left-behind enemy re-enters: just beyond the right screen edge.
export function recycleX(scrollX: number, viewWidth: number, aheadPx: number): number {
  return scrollX + viewWidth + aheadPx;
}
