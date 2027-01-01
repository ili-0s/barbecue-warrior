import { describe, expect, it } from 'vitest';
import { HitStop, floatLook, parryLabel, pickupLabel } from './feel';

describe('HitStop', () => {
  it('passes time straight through when idle', () => {
    expect(new HitStop().advance(16)).toBe(16);
  });

  it('freezes the game for the requested time, then releases the leftover', () => {
    const stop = new HitStop();
    stop.trigger(40);
    expect(stop.frozen).toBe(true);
    expect(stop.advance(16)).toBe(0);
    expect(stop.advance(16)).toBe(0);
    expect(stop.advance(16)).toBe(8); // 8 ms of freeze left, 8 ms of game time
    expect(stop.frozen).toBe(false);
  });

  it('keeps the longer of two overlapping stops instead of adding them', () => {
    const stop = new HitStop();
    stop.trigger(50);
    stop.trigger(20);
    expect(stop.advance(50)).toBe(0);
    expect(stop.frozen).toBe(false);
    stop.trigger(20);
    stop.trigger(50);
    expect(stop.advance(60)).toBe(10);
  });

  it('can be cleared', () => {
    const stop = new HitStop();
    stop.trigger(100);
    stop.clear();
    expect(stop.advance(16)).toBe(16);
  });
});

describe('floatLook', () => {
  it('starts small, overshoots while popping in, and settles at full size', () => {
    const start = floatLook(0, 900, 50, 140, 300);
    const mid = floatLook(70, 900, 50, 140, 300);
    const settled = floatLook(300, 900, 50, 140, 300);
    expect(start.scale).toBeCloseTo(0.6);
    expect(mid.scale).toBeGreaterThan(1);
    expect(settled.scale).toBeCloseTo(1);
  });

  it('climbs to the full rise and fades out only in the last stretch', () => {
    expect(floatLook(0, 900, 50, 140, 300).rise).toBe(0);
    expect(floatLook(900, 900, 50, 140, 300).rise).toBeCloseTo(50);
    expect(floatLook(500, 900, 50, 140, 300).alpha).toBe(1);
    expect(floatLook(750, 900, 50, 140, 300).alpha).toBeCloseTo(0.5);
    expect(floatLook(900, 900, 50, 140, 300).alpha).toBe(0);
  });

  it('clamps ages outside the life span', () => {
    expect(floatLook(-50, 900, 50, 140, 300).rise).toBe(0);
    expect(floatLook(5000, 900, 50, 140, 300).alpha).toBe(0);
  });
});

describe('labels', () => {
  it('formats the pickup and parry text with optional skill points', () => {
    expect(pickupLabel('Paneer')).toBe('+1 PANEER');
    expect(pickupLabel('Chicken Tikka', 180)).toBe('+1 CHICKEN TIKKA  +180');
    expect(parryLabel(209.6)).toBe('PARRY! 210ms');
    expect(parryLabel(209.6, 350)).toBe('PARRY! 210ms  +350');
  });
});
