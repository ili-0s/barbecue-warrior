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
  pickWarriorBodyKey,
  pickWarriorIconKey,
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
  validWarriorNames,
  warriorBodyPngKey,
  warriorBodySvgKey,
  warriorIconSvgKey,
  warriorProceduralBodyKey,
} from './overrides';

describe('art override selection', () => {
  it('prefers an ingredient PNG over SVG and procedural body art', () => {
    expect(pickBodyKey('paneer', ['paneer'], ['paneer'])).toBe(bodyPngKey('paneer'));
    expect(pickBodyKey('paneer', [], ['paneer'])).toBe(bodySvgKey('paneer'));
    expect(pickBodyKey('paneer', [], [])).toBe(proceduralBodyKey('paneer'));
  });

  it('prefers warrior PNG over SVG and procedural fallback', () => {
    expect(pickWarriorBodyKey('female', ['female'], ['female'])).toBe(warriorBodyPngKey('female'));
    expect(pickWarriorBodyKey('female', [], ['female'])).toBe(warriorBodySvgKey('female'));
    expect(pickWarriorBodyKey('female', [], [])).toBe(warriorProceduralBodyKey('female'));
    expect(pickWarriorIconKey('male', [], ['male'])).toBe(warriorIconSvgKey('male'));
    expect([...validWarriorNames(['male', 'female', '../male', 'knight'])]).toEqual(['male', 'female']);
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
    expect([...validPropSvgNames(['katana', 'shoulder_skewer', '../katana', 'fencing_sword'])]).toEqual([
      'katana',
      'shoulder_skewer',
    ]);
    expect([...validUiSvgNames(['heart', 'sound_off', 'special_badge', 'sound', '../heart'])]).toEqual([
      'heart',
      'sound_off',
      'special_badge',
    ]);
    expect(propSvgKey('katana')).toBe('prop-svg:katana');
    expect(uiSvgKey('sound_off')).toBe('ui-sound-off');
  });

  it('selects only the requested background override when present', () => {
    expect(pickBackground('river_bank', ['river_bank'], ['river_bank'])).toBe(backgroundPngKey('river_bank'));
    expect(pickBackground('road_floor', [], ['road_floor'])).toBe(backgroundSvgKey('road_floor'));
    expect(pickBackground('sky_mountains', [], [])).toBeNull();
    expect(pickBackground('road_floor', ['river_bank'], ['river_bank'])).toBeNull();
  });

  it('accepts only known night jungle scenery assets', () => {
    expect([...validScenerySvgNames(['bird', 'camper_van', 'cloud', 'sky_mountains', '../bird'])]).toEqual([
      'bird',
      'camper_van',
      'cloud',
    ]);
    expect(scenerySvgKey('camper_van')).toBe('scenery-svg:camper_van');
  });
});
