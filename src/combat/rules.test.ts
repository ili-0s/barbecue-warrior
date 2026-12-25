import { describe, expect, it } from 'vitest';
import {
  PLAYER_NAME_MAX,
  cleanPlayerName,
  computeAvgReactionMs,
  formatTimer,
  healForPickup,
  inBrawlerReach,
  isValidPlayerName,
  pickupPhase,
  scaleWindupMs,
  waveDifficulty,
} from './rules';

describe('inBrawlerReach', () => {
  const attacker = { x: 100, y: 400, facing: 1 as const };

  it('hits a target in front, in reach and in the same lane', () => {
    expect(inBrawlerReach(attacker, { x: 220, y: 410 }, 150, 34)).toBe(true);
  });

  it('includes the exact edge of reach and of the lane', () => {
    expect(inBrawlerReach(attacker, { x: 250, y: 434 }, 150, 34)).toBe(true);
    expect(inBrawlerReach(attacker, { x: 250, y: 366 }, 150, 34)).toBe(true);
  });

  it('misses a target that is too far away sideways', () => {
    expect(inBrawlerReach(attacker, { x: 251, y: 400 }, 150, 34)).toBe(false);
  });

  it('misses a target that stepped out of the lane', () => {
    expect(inBrawlerReach(attacker, { x: 180, y: 435 }, 150, 34)).toBe(false);
    expect(inBrawlerReach(attacker, { x: 180, y: 365 }, 150, 34)).toBe(false);
  });

  it('misses a target behind the attacker', () => {
    expect(inBrawlerReach(attacker, { x: 60, y: 400 }, 150, 34)).toBe(false);
  });

  it('works when facing left', () => {
    const leftFacing = { x: 300, y: 400, facing: -1 as const };
    expect(inBrawlerReach(leftFacing, { x: 200, y: 400 }, 150, 34)).toBe(true);
    expect(inBrawlerReach(leftFacing, { x: 400, y: 400 }, 150, 34)).toBe(false);
  });
});

describe('computeAvgReactionMs', () => {
  it('returns null when nothing was parried', () => {
    expect(computeAvgReactionMs([])).toBeNull();
  });

  it('averages and rounds to whole milliseconds', () => {
    expect(computeAvgReactionMs([200, 300])).toBe(250);
    expect(computeAvgReactionMs([210, 215, 216])).toBe(214);
  });

  it('ignores impossible samples', () => {
    expect(computeAvgReactionMs([300, -50, Number.NaN, Number.POSITIVE_INFINITY])).toBe(300);
    expect(computeAvgReactionMs([Number.NaN])).toBeNull();
  });
});

describe('waveDifficulty', () => {
  it('rises evenly from 0 to 1 over the run', () => {
    expect(waveDifficulty(0, 120000)).toBe(0);
    expect(waveDifficulty(30000, 120000)).toBe(0.25);
    expect(waveDifficulty(60000, 120000)).toBe(0.5);
    expect(waveDifficulty(120000, 120000)).toBe(1);
  });

  it('never leaves the 0..1 range', () => {
    expect(waveDifficulty(-500, 120000)).toBe(0);
    expect(waveDifficulty(999999, 120000)).toBe(1);
  });

  it('is 0 for a broken duration', () => {
    expect(waveDifficulty(1000, 0)).toBe(0);
    expect(waveDifficulty(Number.NaN, 120000)).toBe(0);
  });
});

describe('scaleWindupMs', () => {
  it('keeps the base windup at the start', () => {
    expect(scaleWindupMs(800, 0, 0.3, 320)).toBe(800);
  });

  it('shortens the windup as difficulty rises', () => {
    expect(scaleWindupMs(800, 0.5, 0.3, 320)).toBe(680);
    expect(scaleWindupMs(800, 1, 0.3, 320)).toBe(560);
  });

  it('never drops below the minimum', () => {
    expect(scaleWindupMs(400, 1, 0.3, 320)).toBe(320);
    expect(scaleWindupMs(800, 5, 0.3, 320)).toBe(560);
  });
});

describe('isValidPlayerName', () => {
  it('accepts 1 to 20 letters, numbers, spaces, underscores and hyphens', () => {
    for (const good of ['A', 'ABC', 'Mr Skewer', 'tikka-fan_99', 'ABCDEFGHIJKLMNOPQRST', 'Sam 7']) {
      expect(isValidPlayerName(good)).toBe(true);
    }
  });

  it('ignores spaces around the name', () => {
    expect(isValidPlayerName('  Sam  ')).toBe(true);
    expect(cleanPlayerName('  Sam  ')).toBe('Sam');
  });

  it('keeps the casing the player typed', () => {
    expect(cleanPlayerName('mIxEd Case')).toBe('mIxEd Case');
  });

  it('rejects empty and whitespace-only names', () => {
    expect(isValidPlayerName('')).toBe(false);
    expect(isValidPlayerName('    ')).toBe(false);
  });

  it('rejects names longer than 20 characters', () => {
    expect(isValidPlayerName('ABCDEFGHIJKLMNOPQRSTU')).toBe(false);
    expect(isValidPlayerName('a'.repeat(PLAYER_NAME_MAX + 1))).toBe(false);
  });

  it('rejects other symbols', () => {
    for (const bad of ['no!', 'a.b', 'a@b', 'a/b', 'caf' + String.fromCharCode(233)]) {
      expect(isValidPlayerName(bad)).toBe(false);
    }
  });
});

describe('formatTimer', () => {
  it('formats minutes and padded seconds', () => {
    expect(formatTimer(120000)).toBe('2:00');
    expect(formatTimer(61000)).toBe('1:01');
    expect(formatTimer(9000)).toBe('0:09');
  });

  it('rounds up so 0:00 means the time is really over', () => {
    expect(formatTimer(119001)).toBe('2:00');
    expect(formatTimer(1)).toBe('0:01');
    expect(formatTimer(0)).toBe('0:00');
  });

  it('clamps bad input to 0:00', () => {
    expect(formatTimer(-2500)).toBe('0:00');
    expect(formatTimer(Number.NaN)).toBe('0:00');
  });
});

describe('pickupPhase', () => {
  it('is fresh, then blinks after 3.5s, then is gone after 5s', () => {
    expect(pickupPhase(0, 3500, 5000)).toBe('fresh');
    expect(pickupPhase(3499, 3500, 5000)).toBe('fresh');
    expect(pickupPhase(3500, 3500, 5000)).toBe('blinking');
    expect(pickupPhase(4999, 3500, 5000)).toBe('blinking');
    expect(pickupPhase(5000, 3500, 5000)).toBe('gone');
  });
});

describe('healForPickup', () => {
  it('heals on every third pickup only', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => healForPickup(n, 3, 1))).toEqual([0, 0, 1, 0, 0, 1]);
  });

  it('never heals for nothing collected or a disabled rule', () => {
    expect(healForPickup(0, 3, 1)).toBe(0);
    expect(healForPickup(3, 0, 1)).toBe(0);
  });
});
