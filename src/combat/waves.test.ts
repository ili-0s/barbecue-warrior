import { describe, expect, it } from 'vitest';
import { isBehindCamera, recycleX, shouldSpawnWave, spawnCount, type SpawnRules, type SpawnState } from './waves';

const RULES: SpawnRules = { advancePx: 400, intervalMs: 6000, emptyDelayMs: 1500, maxAlive: 5 };

function state(over: Partial<SpawnState> = {}): SpawnState {
  return { playerX: 220, lastSpawnX: 220, nowMs: 1000, lastSpawnAtMs: 0, aliveCount: 3, ...over };
}

describe('shouldSpawnWave', () => {
  it('waits while the player has not moved far and the timer is not up', () => {
    expect(shouldSpawnWave(state({ playerX: 500 }), RULES)).toBe(false);
  });

  it('spawns when the player advanced far enough, even with enemies alive', () => {
    expect(shouldSpawnWave(state({ playerX: 620 }), RULES)).toBe(true);
  });

  it('spawns on the timer when the player stands still', () => {
    expect(shouldSpawnWave(state({ nowMs: 6000 }), RULES)).toBe(true);
    expect(shouldSpawnWave(state({ nowMs: 5999 }), RULES)).toBe(false);
  });

  it('spawns after a short pause when nobody is alive', () => {
    expect(shouldSpawnWave(state({ aliveCount: 0, nowMs: 1499 }), RULES)).toBe(false);
    expect(shouldSpawnWave(state({ aliveCount: 0, nowMs: 1500 }), RULES)).toBe(true);
  });

  it('never spawns at the alive cap', () => {
    expect(shouldSpawnWave(state({ aliveCount: 5, playerX: 9999, nowMs: 99999 }), RULES)).toBe(false);
  });
});

describe('spawnCount', () => {
  it('trims the wave to fit under the cap', () => {
    expect(spawnCount(3, 0, 5)).toBe(3);
    expect(spawnCount(3, 4, 5)).toBe(1);
    expect(spawnCount(3, 5, 5)).toBe(0);
    expect(spawnCount(3, 7, 5)).toBe(0);
  });
});

describe('off-screen recycling', () => {
  it('detects an enemy left behind the camera', () => {
    expect(isBehindCamera(100, 600, 200)).toBe(true);
    expect(isBehindCamera(400, 600, 200)).toBe(false);
    expect(isBehindCamera(399, 600, 200)).toBe(true);
  });

  it('puts a recycled enemy ahead of the right screen edge', () => {
    expect(recycleX(600, 960, 70)).toBe(1630);
    expect(isBehindCamera(recycleX(600, 960, 70), 600, 200)).toBe(false);
  });

  it('keeps spawning possible: running right frees the cap through recycling', () => {
    // 5 enemies far behind the camera are all recycled, so the cap is not stuck.
    const xs = [100, 150, 200, 250, 300];
    const camera = 2000;
    const alive = xs.filter((x) => !isBehindCamera(x, camera, 200)).length;
    expect(alive).toBe(0);
    expect(shouldSpawnWave(state({ aliveCount: alive, nowMs: 2000 }), RULES)).toBe(true);
  });
});
