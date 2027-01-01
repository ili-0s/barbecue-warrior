import { ROSTER } from '../data/roster';
import { WARRIORS } from '../data/warriors';

export type BackgroundLayer = 'sky_mountains' | 'mid_hills_trees' | 'river_bank' | 'road_floor';
export type PropName = 'katana' | 'shoulder_skewer';
export type UiName = 'heart' | 'heart_empty' | 'special_badge' | 'go_arrow' | 'sound_on' | 'sound_off';
export type SceneryName = 'bird' | 'camper_van' | 'cloud';

const INGREDIENT_IDS = new Set(ROSTER.map((ingredient) => ingredient.id));
const WARRIOR_IDS = new Set<string>(WARRIORS.map((warrior) => warrior.id));
const BACKGROUND_LAYERS = new Set<BackgroundLayer>(['sky_mountains', 'mid_hills_trees', 'river_bank', 'road_floor']);
const PROP_NAMES = new Set<PropName>(['katana', 'shoulder_skewer']);
const UI_NAMES = new Set<UiName>(['heart', 'heart_empty', 'special_badge', 'go_arrow', 'sound_on', 'sound_off']);
const SCENERY_NAMES = new Set<SceneryName>(['bird', 'camper_van', 'cloud']);

export function validIngredientNames(names: readonly string[]): Set<string> {
  return new Set(names.filter((name) => {
    const icon = name.endsWith('-icon') ? name.slice(0, -5) : name;
    return INGREDIENT_IDS.has(icon);
  }));
}

export function validIngredientSvgNames(names: readonly string[]): Set<string> {
  return new Set(names.filter((name) => {
    const icon = name.endsWith('-icon') ? name.slice(0, -5) : name;
    return INGREDIENT_IDS.has(icon);
  }));
}

export function validWarriorNames(names: readonly string[]): Set<string> {
  return new Set(names.filter((name) => {
    const icon = name.endsWith('-icon') ? name.slice(0, -5) : name;
    return WARRIOR_IDS.has(icon);
  }));
}

export function validPropSvgNames(names: readonly string[]): Set<PropName> {
  return new Set(names.filter((name): name is PropName => PROP_NAMES.has(name as PropName)));
}

export function validUiSvgNames(names: readonly string[]): Set<UiName> {
  return new Set(names.filter((name): name is UiName => UI_NAMES.has(name as UiName)));
}

export function validScenerySvgNames(names: readonly string[]): Set<SceneryName> {
  return new Set(names.filter((name): name is SceneryName => SCENERY_NAMES.has(name as SceneryName)));
}

export function validBackgroundNames(names: readonly string[]): Set<BackgroundLayer> {
  return new Set(names.filter((name): name is BackgroundLayer => BACKGROUND_LAYERS.has(name as BackgroundLayer)));
}

export function proceduralBodyKey(id: string): string {
  return `ingredient-body:${INGREDIENT_IDS.has(id) ? id : ROSTER[0].id}`;
}

export function proceduralIconKey(id: string): string {
  return `ingredient-icon:${INGREDIENT_IDS.has(id) ? id : ROSTER[0].id}`;
}

export function bodyPngKey(id: string): string {
  return `ingredient-png:${INGREDIENT_IDS.has(id) ? id : ROSTER[0].id}`;
}

export function iconPngKey(id: string): string {
  return `ingredient-icon-png:${INGREDIENT_IDS.has(id) ? id : ROSTER[0].id}`;
}

export function bodySvgKey(id: string): string {
  return `ingredient-svg:${INGREDIENT_IDS.has(id) ? id : ROSTER[0].id}`;
}

export function iconSvgKey(id: string): string {
  return `ingredient-icon-svg:${INGREDIENT_IDS.has(id) ? id : ROSTER[0].id}`;
}

export function warriorProceduralBodyKey(id: string): string {
  return `warrior-body:${WARRIOR_IDS.has(id) ? id : WARRIORS[0].id}`;
}

export function warriorBodyPngKey(id: string): string {
  return `warrior-png:${WARRIOR_IDS.has(id) ? id : WARRIORS[0].id}`;
}

export function warriorBodySvgKey(id: string): string {
  return `warrior-svg:${WARRIOR_IDS.has(id) ? id : WARRIORS[0].id}`;
}

export function warriorIconSvgKey(id: string): string {
  return `warrior-icon-svg:${WARRIOR_IDS.has(id) ? id : WARRIORS[0].id}`;
}

export function propSvgKey(name: PropName): string {
  return `prop-svg:${name}`;
}

export function uiSvgKey(name: UiName): string {
  return `ui-${name.replaceAll('_', '-')}`;
}

export function scenerySvgKey(name: SceneryName): string {
  return `scenery-svg:${name}`;
}

export function backgroundPngKey(layer: BackgroundLayer): string {
  return `background-png:${layer}`;
}

export function backgroundSvgKey(layer: BackgroundLayer): string {
  return `background-svg:${layer}`;
}

export function pickBodyKey(id: string, pngNames: readonly string[], svgNames: readonly string[] = []): string {
  const validPngs = validIngredientNames(pngNames);
  const validSvgs = validIngredientSvgNames(svgNames);
  if (validPngs.has(id)) return bodyPngKey(id);
  return validSvgs.has(id) ? bodySvgKey(id) : proceduralBodyKey(id);
}

export function pickIconKey(id: string, pngNames: readonly string[], svgNames: readonly string[] = []): string {
  const validPngs = validIngredientNames(pngNames);
  const validSvgs = validIngredientSvgNames(svgNames);
  if (validPngs.has(`${id}-icon`)) return iconPngKey(id);
  if (validPngs.has(id)) return bodyPngKey(id);
  if (validSvgs.has(id) || validSvgs.has(`${id}-icon`)) return iconSvgKey(id);
  return proceduralIconKey(id);
}

export function pickWarriorBodyKey(id: string, pngNames: readonly string[], svgNames: readonly string[] = []): string {
  const validPngs = validWarriorNames(pngNames);
  const validSvgs = validWarriorNames(svgNames);
  if (validPngs.has(id)) return warriorBodyPngKey(id);
  return validSvgs.has(id) ? warriorBodySvgKey(id) : warriorProceduralBodyKey(id);
}

export function pickWarriorIconKey(id: string, pngNames: readonly string[], svgNames: readonly string[] = []): string {
  const validPngs = validWarriorNames(pngNames);
  const validSvgs = validWarriorNames(svgNames);
  if (validPngs.has(id)) return warriorBodyPngKey(id);
  return validSvgs.has(id) ? warriorIconSvgKey(id) : warriorProceduralBodyKey(id);
}

export function pickBackground(layer: BackgroundLayer, pngNames: readonly string[], svgNames: readonly string[] = []): string | null {
  if (validBackgroundNames(pngNames).has(layer)) return backgroundPngKey(layer);
  return validBackgroundNames(svgNames).has(layer) ? backgroundSvgKey(layer) : null;
}
