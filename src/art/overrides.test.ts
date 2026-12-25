import { describe, expect, it } from 'vitest';
import {
  backgroundPngKey,
  backgroundSvgKey,
  bodyPngKey,
  bodySvgKey,
  iconPngKey,
  iconSvgKey,
  pickBackground,
  pickBodyKey,
  pickIconKey,
  proceduralBodyKey,
  proceduralIconKey,
  propSvgKey,
  scenerySvgKey,
  uiSvgKey,
  validBackgroundNames,
  validIngredientNames,
  validIngredientSvgNames,
  validPropSvgNames,
  validScenerySvgNames,
  validUiSvgNames,
} from './overrides';

describe('art override selection', () => {
  it('prefers an ingredient PNG over SVG and procedural body art', () => {
    expect(pickBodyKey('paneer', ['paneer'], ['paneer'])).toBe(bodyPngKey('paneer'));
    expect(pickBodyKey('paneer', [], ['paneer'])).toBe(bodySvgKey('paneer'));
    expect(pickBodyKey('paneer', [], [])).toBe(proceduralBodyKey('paneer'));
  });

  it('uses icon PNG, body PNG, SVG, then procedural art for icons', () => {
    expect(pickIconKey('tomato', ['tomato', 'tomato-icon'], ['tomato'])).toBe(iconPngKey('tomato'));
    expect(pickIconKey('tomato', ['tomato'], ['tomato'])).toBe(bodyPngKey('tomato'));
    expect(pickIconKey('tomato', [], ['tomato'])).toBe(iconSvgKey('tomato'));
    expect(pickIconKey('tomato', [], [])).toBe(proceduralIconKey('tomato'));
  });

  it('ignores unknown names, malformed IDs and unsupported background layers', () => {
    expect([...validIngredientNames(['paneer', '../paneer', 'not-food', 'capsicum-icon'])]).toEqual(['paneer', 'capsicum-icon']);
    expect([...validIngredientSvgNames(['paneer', '../paneer', 'capsicum-icon', 'noise'])]).toEqual(['paneer', 'capsicum-icon']);
    expect([...validBackgroundNames(['sky_mountains', 'roof', '../../road_floor'])]).toEqual(['sky_mountains']);
    expect(pickBodyKey('unknown', ['unknown'])).toBe(proceduralBodyKey('paneer'));
  });

  it('accepts only known prop and UI icon names', () => {
    expect([...validPropSvgNames(['fencing_sword', 'shoulder_skewer', '../fencing_sword', 'knife'])]).toEqual([
      'fencing_sword',
      'shoulder_skewer',
    ]);
    expect([...validUiSvgNames(['heart', 'sound_off', 'special_badge', 'sound', '../heart'])]).toEqual([
      'heart',
      'sound_off',
      'special_badge',
    ]);
    expect(propSvgKey('fencing_sword')).toBe('prop-svg:fencing_sword');
    expect(uiSvgKey('sound_off')).toBe('ui-sound-off');
  });

  it('selects only the requested background override when present', () => {
    expect(pickBackground('river_bank', ['river_bank'], ['river_bank'])).toBe(backgroundPngKey('river_bank'));
    expect(pickBackground('road_floor', [], ['road_floor'])).toBe(backgroundSvgKey('road_floor'));
    expect(pickBackground('sky_mountains', [], [])).toBeNull();
    expect(pickBackground('road_floor', ['river_bank'], ['river_bank'])).toBeNull();
  });

  it('accepts only known valley scenery assets', () => {
    expect([...validScenerySvgNames(['bird', 'tandoor_stall', 'cloud', 'sky_mountains', '../bird'])]).toEqual([
      'bird',
      'tandoor_stall',
      'cloud',
    ]);
    expect(scenerySvgKey('bird')).toBe('scenery-svg:bird');
  });
});