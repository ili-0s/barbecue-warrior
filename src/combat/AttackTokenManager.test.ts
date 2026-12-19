import { describe, expect, it } from 'vitest';
import { AttackTokenManager } from './AttackTokenManager';

describe('AttackTokenManager', () => {
  it('hands out at most two tokens by default', () => {
    const tokens = new AttackTokenManager();
    expect(tokens.request(1)).toBe(true);
    expect(tokens.request(2)).toBe(true);
    expect(tokens.request(3)).toBe(false);
    expect(tokens.activeCount).toBe(2);
    expect(tokens.has(3)).toBe(false);
  });

  it('does not use up a second token when a holder asks again', () => {
    const tokens = new AttackTokenManager();
    expect(tokens.request(1)).toBe(true);
    expect(tokens.request(1)).toBe(true);
    expect(tokens.activeCount).toBe(1);
  });

  it('frees a token for the next enemy on release', () => {
    const tokens = new AttackTokenManager();
    tokens.request(1);
    tokens.request(2);
    tokens.release(1);
    expect(tokens.request(3)).toBe(true);
    expect(tokens.has(1)).toBe(false);
    expect(tokens.activeCount).toBe(2);
  });

  it('ignores a release from an enemy without a token', () => {
    const tokens = new AttackTokenManager();
    tokens.request(1);
    tokens.release(99);
    expect(tokens.activeCount).toBe(1);
  });

  it('only lets token holders start an attack', () => {
    const tokens = new AttackTokenManager();
    tokens.request(1);
    expect(tokens.tryStartAttack(2, 1000)).toBe(false);
    expect(tokens.tryStartAttack(1, 1000)).toBe(true);
  });

  it('spaces out attack starts by the minimum gap', () => {
    const tokens = new AttackTokenManager(2, 450);
    tokens.request(1);
    tokens.request(2);
    expect(tokens.tryStartAttack(1, 1000)).toBe(true);
    expect(tokens.tryStartAttack(2, 1200)).toBe(false);
    expect(tokens.tryStartAttack(2, 1450)).toBe(true);
  });

  it('forgets everything on reset', () => {
    const tokens = new AttackTokenManager(2, 450);
    tokens.request(1);
    tokens.request(2);
    tokens.tryStartAttack(1, 1000);
    tokens.reset();
    expect(tokens.activeCount).toBe(0);
    expect(tokens.request(3)).toBe(true);
    expect(tokens.tryStartAttack(3, 1001)).toBe(true);
  });
});
