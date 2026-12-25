import { ROSTER } from '../data/roster';

export type BackgroundLayer = 'sky' | 'buildings' | 'stalls' | 'floor';

const INGREDIENT_IDS = new Set(ROSTER.map((ingredient) => ingredient.id));
const BACKGROUND_LAYERS = new Set<BackgroundLayer>(['sky', 'buildings', 'stalls', 'floor']);

export function validIngredientNames(names: readonly string[]): Set<string> {
  return new Set(names.filter((name) => {
    const icon = name.endsWith('-icon') ? name.slice(0, -5) : name;
    return INGREDIENT_IDS.has(icon);
  }));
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

export function backgroundPngKey(layer: BackgroundLayer): string {
  return `background-png:${layer}`;
}

export function pickBodyKey(id: string, names: readonly string[]): string {
  const valid = validIngredientNames(names);
  return valid.has(id) ? bodyPngKey(id) : proceduralBodyKey(id);
}

export function pickIconKey(id: string, names: readonly string[]): string {
  const valid = validIngredientNames(names);
  if (valid.has(`${id}-icon`)) return iconPngKey(id);
  if (valid.has(id)) return bodyPngKey(id);
  return proceduralIconKey(id);
}

export function pickBackground(layer: BackgroundLayer, names: readonly string[]): string | null {
  return validBackgroundNames(names).has(layer) ? backgroundPngKey(layer) : null;
}