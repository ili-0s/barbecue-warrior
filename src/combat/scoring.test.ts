import { describe, expect, it } from 'vitest';
import {
  buildDistributionItems,
  computeKillPoints,
  computeParryPoints,
  computePickupPoints,
  computeScoreBreakdown,
  computeSkillGrade,
  computeSpecialMultiBonus,
  formatPoints,
  streakMultiplier,
} from './scoring';

describe('streakMultiplier', () => {
  it('starts at 1x and climbs +0.25x per consecutive parry up to 3.0x', () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(1)).toBe(1);
    expect(streakMultiplier(2)).toBe(1.25);
    expect(streakMultiplier(5)).toBe(2);
    expect(streakMultiplier(9)).toBe(3);
    expect(streakMultiplier(25)).toBe(3);
  });
});

describe('live combat points', () => {
  it('rewards parrying generously, scaling with faster reflexes and active streaks', () => {
    const slow = computeParryPoints(800, 1);
    const medium = computeParryPoints(400, 1);
    const fast = computeParryPoints(150, 1);
    const streaked = computeParryPoints(150, 5);
    const plainKill = computeKillPoints(160, 1, false);
    expect(slow).toBe(250);
    expect(slow).toBeGreaterThan(plainKill);
    expect(medium).toBeGreaterThan(slow);
    expect(fast).toBeGreaterThan(medium);
    expect(fast).toBe(600); // 250 base + 350 capped reflex bonus
    expect(streaked).toBe(1200); // 2.0x multiplier
  });

  it('rewards harder enemies, stun finishers, multi-hits, and skewered pickups', () => {
    const paneerKill = computeKillPoints(100, 1, false);
    const chilliKill = computeKillPoints(250, 1, false);
    const stunKill = computeKillPoints(100, 1, true);
    expect(chilliKill).toBeGreaterThan(paneerKill);
    expect(stunKill).toBe(250); // 100 base + 150 stun finisher
    expect(computeKillPoints(100, 5, true)).toBe(500);

    expect(computeSpecialMultiBonus(1, 3)).toBe(0);
    expect(computeSpecialMultiBonus(3, 1)).toBe(400);
    expect(computeSpecialMultiBonus(3, 5)).toBe(800);

    expect(computePickupPoints(100, 1)).toBe(75);
    expect(computePickupPoints(200, 5)).toBe(300);
  });
});

describe('end-of-run score breakdown and skill grade', () => {
  it('tracks itemized combat buckets plus survival, untouchable, reflex, and streak bonuses', () => {
    const result = computeScoreBreakdown({
      parryPoints: 6400,
      killPoints: 3200,
      skewerPoints: 1400,
      specialPoints: 600,
      survived: true,
      remainingHealth: 5,
      hitsTaken: 0,
      avgReactionMs: 260,
      maxStreak: 10,
    });
    expect(result.parryPoints).toBe(6400);
    expect(result.killPoints).toBe(3200);
    expect(result.skewerPoints).toBe(1400);
    expect(result.specialPoints).toBe(600);
    expect(result.combatPoints).toBe(11600);
    expect(result.survivalBonus).toBe(500 + 5 * 150);
    expect(result.untouchableBonus).toBe(1200);
    expect(result.reflexBonus).toBe(1100);
    expect(result.streakBonus).toBe(1800);
    expect(result.totalScore).toBe(11600 + 1250 + 1200 + 1100 + 1800);
    expect(result.grade).toBe('A');

    const dist = buildDistributionItems(result, result.totalScore);
    expect(dist[0].key).toBe('parry');
    expect(dist[0].points).toBe(6400);
    expect(dist[0].percent).toBe(Math.round((6400 / result.totalScore) * 100));
    expect(dist.reduce((acc, item) => acc + item.points, 0)).toBe(result.totalScore);
  });

  it('withholds survival and untouchable bonuses when the player dies early', () => {
    const result = computeScoreBreakdown({
      combatPoints: 1800,
      survived: false,
      remainingHealth: 0,
      hitsTaken: 5,
      avgReactionMs: null,
      maxStreak: 0,
    });
    expect(result.survivalBonus).toBe(0);
    expect(result.untouchableBonus).toBe(0);
    expect(result.reflexBonus).toBe(0);
    expect(result.streakBonus).toBe(0);
    expect(result.totalScore).toBe(1800);
    expect(result.grade).toBe('D');
  });

  it('separates grades cleanly from D up to S+', () => {
    expect(computeSkillGrade(1200, false, 5)).toBe('D');
    expect(computeSkillGrade(3000, true, 3)).toBe('C');
    expect(computeSkillGrade(6500, true, 2)).toBe('B');
    expect(computeSkillGrade(12000, true, 1)).toBe('A');
    expect(computeSkillGrade(18000, true, 1)).toBe('S');
    expect(computeSkillGrade(21000, true, 0)).toBe('S+'); // untouchable S+ threshold
    expect(computeSkillGrade(26000, true, 1)).toBe('S+');
  });

  it('formats scores with thousands separators', () => {
    expect(formatPoints(0)).toBe('0');
    expect(formatPoints(12450)).toBe('12,450');
  });
});
