import Phaser from 'phaser';
import { ROSTER } from '../data/roster';
import { BODY_H, BODY_W, drawIngredient, type ArtPoint, type Pen } from './IngredientArt';
import {
  backgroundPngKey,
  bodyPngKey,
  iconPngKey,
  pickBackground,
  pickBodyKey,
  pickIconKey,
  proceduralBodyKey,
  proceduralIconKey,
  validBackgroundNames,
  validIngredientNames,
  type BackgroundLayer,
} from './overrides';
import { backgroundPngs, ingredientPngs } from 'virtual:art-overrides';

export const EMBER_TEXTURE = 'art-particle-ember';
export const SMOKE_TEXTURE = 'art-particle-smoke';

function makePen(graphics: Phaser.GameObjects.Graphics): Pen {
  return {
    fillStyle: (colour, alpha) => graphics.fillStyle(colour, alpha),
    fillRect: (x, y, width, height) => graphics.fillRect(x, y, width, height),
    fillRoundedRect: (x, y, width, height, radius) => graphics.fillRoundedRect(x, y, width, height, radius),
    fillCircle: (x, y, radius) => graphics.fillCircle(x, y, radius),
    fillEllipse: (x, y, width, height) => graphics.fillEllipse(x, y, width, height),
    fillTriangle: (x1, y1, x2, y2, x3, y3) => graphics.fillTriangle(x1, y1, x2, y2, x3, y3),
    fillPoints: (points: readonly ArtPoint[]) => {
      if (points.length < 3) return;
      graphics.beginPath().moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) graphics.lineTo(points[i].x, points[i].y);
      graphics.closePath().fillPath();
    },
    lineStyle: (width, colour, alpha) => graphics.lineStyle(width, colour, alpha),
    lineBetween: (x1, y1, x2, y2) => graphics.lineBetween(x1, y1, x2, y2),
  };
}

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: (graphics: Phaser.GameObjects.Graphics) => void) {
  if (scene.textures.exists(key)) return;
  const graphics = scene.make.graphics({ add: false });
  draw(graphics);
  graphics.generateTexture(key, width, height);
  graphics.destroy();
}

export function queueArtOverrides(scene: Phaser.Scene): void {
  const availableIngredients = validIngredientNames(ingredientPngs);
  const availableBackgrounds = validBackgroundNames(backgroundPngs);

  for (const id of availableIngredients) {
    const isIcon = id.endsWith('-icon');
    const ingredientId = isIcon ? id.slice(0, -5) : id;
    const key = isIcon ? iconPngKey(ingredientId) : bodyPngKey(ingredientId);
    scene.load.image(key, `assets/ingredients/${id}.png`);
  }
  for (const layer of availableBackgrounds) {
    scene.load.image(backgroundPngKey(layer), `assets/backgrounds/${layer}.png`);
  }
}

export function buildArtTextures(scene: Phaser.Scene): void {
  for (const { id } of ROSTER) {
    bake(scene, proceduralBodyKey(id), BODY_W, BODY_H, (graphics) => {
      drawIngredient(makePen(graphics), id, BODY_W / 2, BODY_H, 1);
    });
    bake(scene, proceduralIconKey(id), 48, 48, (graphics) => {
      drawIngredient(makePen(graphics), id, 24, 44, 0.4);
    });
  }

  bake(scene, EMBER_TEXTURE, 16, 16, (graphics) => {
    graphics.fillStyle(0xffc64a, 1).fillCircle(8, 8, 6);
    graphics.fillStyle(0xfff1a3, 0.9).fillCircle(8, 8, 3);
  });
  bake(scene, SMOKE_TEXTURE, 24, 24, (graphics) => {
    graphics.fillStyle(0x9b8583, 0.48).fillCircle(8, 14, 7);
    graphics.fillStyle(0xc3aaa2, 0.34).fillCircle(15, 9, 7);
    graphics.fillStyle(0x75686d, 0.3).fillCircle(13, 17, 5);
  });
}

export function bodyTexture(scene: Phaser.Scene, id: string): string {
  const selected = pickBodyKey(id, ingredientPngs);
  return scene.textures.exists(selected) ? selected : proceduralBodyKey(id);
}

export function iconTexture(scene: Phaser.Scene, id: string): string {
  const selected = pickIconKey(id, ingredientPngs);
  return scene.textures.exists(selected) ? selected : proceduralIconKey(id);
}

export function backgroundTexture(scene: Phaser.Scene, layer: BackgroundLayer): string | null {
  const selected = pickBackground(layer, backgroundPngs);
  return selected && scene.textures.exists(selected) ? selected : null;
}
