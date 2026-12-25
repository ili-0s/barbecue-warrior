import { describe, expect, it } from 'vitest';
import { BRAWLER } from '../config';
import { AttackTokenManager } from './AttackTokenManager';
import { EnemyBrain, type BrainBody, type BrainEvent, type BrainStats, type BrainWorld } from './EnemyBrain';

const STATS: BrainStats = { moveSpeed: 280, windupMs: 700, lungeMs: 250, lungeSpeed: 640, recoverMs: 480 };
const FRAME_MS = 16;

// A small repeatable random number generator, so the tests never flake.
function seededRng(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeWorld(nowMs = 0): BrainWorld {
  return {
    nowMs,
    difficulty: 0,
    target: { x: 1000, y: 840 },
    bounds: { minX: 0, maxX: 4000, minY: BRAWLER.floorMinY, maxY: BRAWLER.floorMaxY },
  };
}

// Runs one brain until it reports the wanted event. Returns the time it happened.
function runUntil(brain: EnemyBrain, world: BrainWorld, wanted: BrainEvent, limitMs = 20000): number {
  for (let elapsed = 0; elapsed < limitMs; elapsed += FRAME_MS) {
    world.nowMs += FRAME_MS;
    if (brain.update(FRAME_MS, world) === wanted) return world.nowMs;
  }
  throw new Error(`"${wanted}" did not happen within ${limitMs}ms`);
}

describe('EnemyBrain', () => {
  it('never lets more than two enemies attack at once', () => {
    const tokens = new AttackTokenManager(BRAWLER.maxAttackers, BRAWLER.attackGapMs);
    const rng = seededRng(7);
    const bodies: BrainBody[] = [];
    const brains: EnemyBrain[] = [];
    for (let i = 0; i < 5; i++) {
      bodies.push({ x: 1800 + i * 160, y: 720 + i * 60, facing: -1 });
      brains.push(new EnemyBrain(i, bodies[i], STATS, tokens, rng));
    }

    const world = makeWorld();
    const strikesBy = new Set<number>();
    let mostAttackers = 0;

    for (let elapsed = 0; elapsed < 60000; elapsed += FRAME_MS) {
      world.nowMs += FRAME_MS;
      for (const brain of brains) {
        if (brain.update(FRAME_MS, world) === 'strike') strikesBy.add(brain.id);
      }
      mostAttackers = Math.max(mostAttackers, brains.filter((brain) => brain.attacking).length);
      expect(tokens.activeCount).toBeLessThanOrEqual(2);
    }

    expect(mostAttackers).toBe(2);
    expect(strikesBy.size).toBe(5); // and everyone still gets a turn
  });

  it('keeps enemies without a token at a distance and out of the lane', () => {
    const tokens = new AttackTokenManager(2);
    tokens.request(100); // both tokens are taken by someone else
    tokens.request(101);
    const body: BrainBody = { x: 1240, y: 840, facing: -1 };
    const brain = new EnemyBrain(1, body, STATS, tokens, seededRng(3));
    const world = makeWorld();

    for (let elapsed = 0; elapsed < 15000; elapsed += FRAME_MS) {
      world.nowMs += FRAME_MS;
      expect(brain.update(FRAME_MS, world)).toBeNull();
      if (elapsed < 4000) continue; // give it time to walk out to its first spot
      expect(brain.phase).toBe('flank');
      const closeSideways = Math.abs(body.x - world.target.x) <= BRAWLER.ai.strikeRange;
      const inLane = Math.abs(body.y - world.target.y) <= BRAWLER.laneTolerance;
      expect(closeSideways && inLane).toBe(false);
    }
  });

  it('telegraphs, then lunges, then strikes, with the roster timings', () => {
    const tokens = new AttackTokenManager(2);
    const body: BrainBody = { x: 1600, y: 760, facing: -1 };
    const brain = new EnemyBrain(1, body, STATS, tokens, seededRng(11));
    const world = makeWorld();

    const windupAt = runUntil(brain, world, 'windup');
    expect(brain.phase).toBe('windup');
    expect(brain.windupStartMs).toBe(windupAt);
    expect(tokens.has(1)).toBe(true);
    expect(Math.abs(body.x - world.target.x)).toBeLessThanOrEqual(BRAWLER.ai.strikeRange);
    expect(Math.abs(body.y - world.target.y)).toBeLessThanOrEqual(BRAWLER.ai.strikeLaneAlign);

    const windupX = body.x;
    const lungeAt = runUntil(brain, world, 'lunge');
    expect(body.x).toBe(windupX); // stands still while telegraphing
    expect(lungeAt - windupAt).toBeGreaterThanOrEqual(STATS.windupMs);
    expect(lungeAt - windupAt).toBeLessThan(STATS.windupMs + 2 * FRAME_MS);

    const strikeAt = runUntil(brain, world, 'strike');
    expect(strikeAt - lungeAt).toBeGreaterThanOrEqual(STATS.lungeMs);
    expect(body.x).toBeLessThan(windupX); // it travelled toward the player
    expect(brain.phase).toBe('recover');
  });

  it('winds up faster late in the run', () => {
    const timeWindup = (difficulty: number) => {
      const tokens = new AttackTokenManager(2);
      const brain = new EnemyBrain(1, { x: 1600, y: 760, facing: -1 }, STATS, tokens, seededRng(11));
      const world = { ...makeWorld(), difficulty };
      const windupAt = runUntil(brain, world, 'windup');
      return runUntil(brain, world, 'lunge') - windupAt;
    };

    expect(timeWindup(1)).toBeLessThan(timeWindup(0));
  });

  it('gives its token back after an attack', () => {
    const tokens = new AttackTokenManager(2);
    const brain = new EnemyBrain(1, { x: 1600, y: 760, facing: -1 }, STATS, tokens, seededRng(11));
    const world = makeWorld();

    runUntil(brain, world, 'strike');
    expect(tokens.has(1)).toBe(true); // still recovering
    for (let elapsed = 0; elapsed <= STATS.recoverMs; elapsed += FRAME_MS) brain.update(FRAME_MS, world);
    expect(brain.phase).toBe('flank');
    expect(tokens.has(1)).toBe(false);
  });

  it('is stunned by a parry, then goes back to waiting', () => {
    const tokens = new AttackTokenManager(2);
    const brain = new EnemyBrain(1, { x: 1600, y: 760, facing: -1 }, STATS, tokens, seededRng(11));
    const world = makeWorld();

    runUntil(brain, world, 'lunge');
    brain.stun(900);
    expect(brain.phase).toBe('stunned');
    for (let elapsed = 0; elapsed < 880; elapsed += FRAME_MS) brain.update(FRAME_MS, world);
    expect(brain.phase).toBe('stunned');
    for (let elapsed = 0; elapsed < 40; elapsed += FRAME_MS) brain.update(FRAME_MS, world);
    expect(brain.phase).toBe('flank');
    expect(tokens.activeCount).toBe(0);
  });

  it('flinches when struck, but not once its attack has begun', () => {
    const tokens = new AttackTokenManager(2);
    const brain = new EnemyBrain(1, { x: 1600, y: 760, facing: -1 }, STATS, tokens, seededRng(11));
    const world = makeWorld();

    expect(brain.hurt(200)).toBe(true);
    expect(brain.phase).toBe('hurt');

    runUntil(brain, world, 'windup');
    expect(brain.hurt(200)).toBe(false);
    expect(brain.phase).toBe('windup');
  });

  it('frees its token when disposed', () => {
    const tokens = new AttackTokenManager(2);
    const brain = new EnemyBrain(1, { x: 1600, y: 760, facing: -1 }, STATS, tokens, seededRng(11));

    runUntil(brain, makeWorld(), 'windup');
    brain.dispose();
    expect(tokens.activeCount).toBe(0);
  });
});
