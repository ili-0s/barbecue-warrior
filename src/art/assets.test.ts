import { describe, expect, it } from 'vitest';
import { ROSTER } from '../data/roster';
import { WARRIORS } from '../data/warriors';
import { faceData, SVG_FEET, svgToLocal, warriorFaceData } from './CharacterArt';

const ingredientSvgs = import.meta.glob('../../public/assets/ingredients/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;
const warriorSvgs = import.meta.glob('../../public/assets/warriors/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;
const propSvgs = import.meta.glob('../../public/assets/props/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;
const uiSvgs = import.meta.glob('../../public/assets/ui/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;
const backgroundSvgs = import.meta.glob('../../public/assets/backgrounds/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

function fileName(path: string) {
  return path.slice(path.lastIndexOf('/') + 1, -4);
}

function sourceByName(files: Record<string, string>, name: string) {
  const entry = Object.entries(files).find(([path]) => fileName(path) === name);
  expect(entry, `${name}.svg exists`).toBeDefined();
  return entry![1];
}

function expectSvgIsWellFormed(source: string, name: string) {
  const tags = source.match(/<\/?[A-Za-z][\w:-]*\b[^>]*>/g) ?? [];
  const stack: string[] = [];
  for (const tag of tags) {
    const nameMatch = tag.match(/^<\/?([A-Za-z][\w:-]*)/);
    expect(nameMatch, `${name}: valid tag ${tag}`).toBeTruthy();
    const tagName = nameMatch![1];
    if (tag.startsWith('</')) {
      expect(stack.pop(), `${name}: matching closing ${tagName}`).toBe(tagName);
    } else if (!tag.endsWith('/>')) {
      stack.push(tagName);
    }
  }
  expect(stack, `${name}: no unclosed tags`).toEqual([]);
  expect(tags[0], `${name}: svg root`).toMatch(/^<svg\b/);
  expect(tags[tags.length - 1], `${name}: svg closing root`).toBe('</svg>');
}

function expectSvgSize(source: string, name: string) {
  expect(source, `${name}: width`).toMatch(/\bwidth="\d+"/);
  expect(source, `${name}: height`).toMatch(/\bheight="\d+"/);
  expect(source, `${name}: viewBox`).toMatch(/\bviewBox="0 0 \d+ \d+"/);
}

function expectHorizontalSeam(source: string, name: string) {
  const paths = [...source.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((match) => match[1]);
  const spanningPaths = paths.filter((path) => /^M0\s+-?\d+(?:\.\d+)?/.test(path) && /1920\s+-?\d+(?:\.\d+)?/.test(path));
  expect(spanningPaths.length, `${name}: has paths spanning both tile edges`).toBeGreaterThan(0);
  for (const path of spanningPaths) {
    const start = path.match(/^M0\s+(-?\d+(?:\.\d+)?)/);
    const endMatches = [...path.matchAll(/1920\s+(-?\d+(?:\.\d+)?)/g)];
    expect(Number(start?.[1]), `${name}: path starts at the same edge height`).toBe(Number(endMatches.at(-1)?.[1]));
  }
}

describe('bundled SVG art', () => {
  it('includes a correctly sized, face-tagged SVG for every evil roster ingredient', () => {
    expect(Object.keys(ingredientSvgs).map(fileName).sort()).toEqual(ROSTER.map(({ id }) => id).sort());
    expect(SVG_FEET).toEqual({ x: 64, y: 152 });
    expect(svgToLocal(SVG_FEET)).toEqual({ x: 0, y: 0 });

    for (const { id } of ROSTER) {
      const source = sourceByName(ingredientSvgs, id);
      expectSvgSize(source, id);
      expect(source, `${id}: standard 128x160 viewBox`).toMatch(/<svg\b[^>]*width="128"[^>]*height="160"[^>]*viewBox="0 0 128 160"/);
      expectSvgIsWellFormed(source, id);
      const feet = [...source.matchAll(/<ellipse cx="([0-9.]+)" cy="([0-9.]+)" rx="10" ry="5"/g)];
      expect(feet, `${id}: two feet aligned to the anchor`).toHaveLength(2);
      expect(feet.map((foot) => Number(foot[2]) + 5)).toEqual([SVG_FEET.y, SVG_FEET.y]);
      expect((Number(feet[0][1]) + Number(feet[1][1])) / 2).toBe(SVG_FEET.x);

      const face = faceData(id)!;
      for (const [eye, point] of [['eye-left', face.leftEye], ['eye-right', face.rightEye]] as const) {
        const values = source.match(new RegExp(`<ellipse\\s+id="${eye}"\\s+cx="([0-9.]+)"\\s+cy="([0-9.]+)"`));
        expect(values, `${id}: ${eye}`).toBeTruthy();
        expect({ x: Number(values![1]), y: Number(values![2]) }).toEqual(point);
      }
    }
  });

  it('includes correctly sized, face-tagged SVGs for both playable human campers', () => {
    expect(Object.keys(warriorSvgs).map(fileName).sort()).toEqual(WARRIORS.map(({ id }) => id).sort());
    for (const { id } of WARRIORS) {
      const source = sourceByName(warriorSvgs, id);
      expectSvgSize(source, id);
      expect(source, `${id}: standard 128x160 viewBox`).toMatch(/<svg\b[^>]*width="128"[^>]*height="160"[^>]*viewBox="0 0 128 160"/);
      expectSvgIsWellFormed(source, id);
      const feet = [...source.matchAll(/<ellipse cx="([0-9.]+)" cy="([0-9.]+)" rx="10" ry="5"/g)];
      expect(feet, `${id}: two boots aligned to the anchor`).toHaveLength(2);
      expect(feet.map((foot) => Number(foot[2]) + 5)).toEqual([SVG_FEET.y, SVG_FEET.y]);
      expect((Number(feet[0][1]) + Number(feet[1][1])) / 2).toBe(SVG_FEET.x);

      const face = warriorFaceData(id)!;
      for (const [eye, point] of [['eye-left', face.leftEye], ['eye-right', face.rightEye]] as const) {
        const values = source.match(new RegExp(`<ellipse\\s+id="${eye}"\\s+cx="([0-9.]+)"\\s+cy="([0-9.]+)"`));
        expect(values, `${id}: ${eye}`).toBeTruthy();
        expect({ x: Number(values![1]), y: Number(values![2]) }).toEqual(point);
      }
    }
  });

  it('includes valid fixed-size SVGs for katana, shoulder skewer, and all six UI icons', () => {
    expect(Object.keys(propSvgs).map(fileName).sort()).toEqual(['katana', 'shoulder_skewer']);
    expect(Object.keys(uiSvgs).map(fileName).sort()).toEqual([
      'go_arrow',
      'heart',
      'heart_empty',
      'sound_off',
      'sound_on',
      'special_badge',
    ]);
    for (const [name, source] of [...Object.entries(propSvgs), ...Object.entries(uiSvgs)]) {
      const file = fileName(name);
      expectSvgSize(source, file);
      expectSvgIsWellFormed(source, file);
    }
  });

  it('includes the seamless night jungle-mountain layers and camper van scenery SVGs', () => {
    expect(Object.keys(backgroundSvgs).map(fileName).sort()).toEqual([
      'bird',
      'camper_van',
      'cloud',
      'mid_hills_trees',
      'river_bank',
      'road_floor',
      'sky_mountains',
    ]);

    for (const layer of ['sky_mountains', 'mid_hills_trees', 'river_bank', 'road_floor']) {
      const source = sourceByName(backgroundSvgs, layer);
      expect(source, `${layer}: tile dimensions`).toMatch(/<svg\b[^>]*width="1920"[^>]*height="1080"[^>]*viewBox="0 0 1920 1080"/);
      expectSvgIsWellFormed(source, layer);
      expectHorizontalSeam(source, layer);
    }

    for (const [name, dimensions] of Object.entries({ bird: '128" height="48', cloud: '240" height="100', camper_van: '640" height="426' })) {
      const source = sourceByName(backgroundSvgs, name);
      expect(source, `${name}: fixed dimensions`).toContain(`width="${dimensions}`);
      expectSvgSize(source, name);
      expectSvgIsWellFormed(source, name);
    }
  });
});
