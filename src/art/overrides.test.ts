import { describe, expect, it } from 'vitest';
import { backgroundPngKey, bodyPngKey, iconPngKey, pickBackground, pickBodyKey, pickIconKey, proceduralBodyKey, proceduralIconKey, validBackgroundNames, validIngredientNames } from './overrides';

describe('art override selection', () => {
  it('prefers an ingredient PNG over procedural body art', () => {
    expect(pickBodyKey('paneer', ['paneer'])).toBe(bodyPngKey('paneer'));
    expect(pickBodyKey('paneer', [])).toBe(proceduralBodyKey('paneer'));
  });

  it('uses the icon PNG first, then body PNG, then procedural art', () => {
    expect(pickIconKey('tomato', ['tomato', 'tomato-icon'])).toBe(iconPngKey('tomato'));
    expect(pickIconKey('tomato', ['tomato'])).toBe(bodyPngKey('tomato'));
    expect(pickIconKey('tomato', [])).toBe(proceduralIconKey('tomato'));
  });

  it('ignores unknown names, malformed IDs and unsupported background layers', () => {
    expect([...validIngredientNames(['paneer', '../paneer', 'not-food', 'capsicum-icon'])]).toEqual(['paneer', 'capsicum-icon']);
    expect([...validBackgroundNames(['sky', 'roof', '../../floor'])]).toEqual(['sky']);
    expect(pickBodyKey('unknown', ['unknown'])).toBe(proceduralBodyKey('paneer'));
  });

  it('selects only the requested background override when present', () => {
    expect(pickBackground('stalls', ['stalls'])).toBe(backgroundPngKey('stalls'));
    expect(pickBackground('floor', ['stalls'])).toBeNull();
  });
});