import Phaser from 'phaser';
import { WORLD_SCALE } from '../config';
import { ROSTER } from '../data/roster';
import { BODY_H, BODY_W, drawIngredient, type ArtPoint, type Pen } from './IngredientArt';
import { faceData, svgBodyDisplaySize, SVG_FEET, SVG_HEIGHT, SVG_WIDTH, type FaceData } from './CharacterArt';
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
  propSvgKey,
  scenerySvgKey,
  proceduralBodyKey,
  proceduralIconKey,
  uiSvgKey,
  validBackgroundNames,
  validIngredientNames,
  validIngredientSvgNames,
  validPropSvgNames,
  validScenerySvgNames,
  validUiSvgNames,
  type BackgroundLayer,
  type PropName,
  type SceneryName,
  type UiName,
} from './overrides';
import { backgroundPngs, backgroundSvgs, ingredientPngs, ingredientSvgs, propSvgs, scenerySvgs, uiSvgs } from 'virtual:art-overrides';

export const EMBER_TEXTURE = 'art-particle-ember';
export const SMOKE_TEXTURE = 'art-particle-smoke';
export const CLOUD_TEXTURE = 'scenery-cloud-fallback';
export const BIRD_TEXTURE = 'scenery-bird-fallback';
export const STALL_TEXTURE = 'scenery-stall-fallback';
export const SHIMMER_TEXTURE = 'scenery-river-shimmer';
export const FLAG_TEXTURE = 'scenery-flag';
export const LANTERN_TEXTURE = 'scenery-lantern-glow';

export const UI_HEART = 'ui-heart';
export const UI_HEART_EMPTY = 'ui-heart-empty';
export const UI_PIP = 'ui-pip';
export const UI_PIP_EMPTY = 'ui-pip-empty';
export const UI_ARROW = 'ui-go-arrow';
export const UI_SPECIAL_BADGE = 'ui-special-badge';
export const UI_SOUND_ON = 'ui-sound-on';
export const UI_SOUND_OFF = 'ui-sound-off';

export interface BodyArt {
  key: string;
  width: number;
  height: number;
  originX: number;
  originY: number;
  bakedFace: FaceData | null;
}

// Wraps a Graphics object so art can be written in its original 960x540
// coordinates and baked at `k` times the size. Every position and line width
// is multiplied by k, which is how the procedural art stays sharp at 1920x1080.
export function makePen(graphics: Phaser.GameObjects.Graphics, k = 1): Pen {
  return {
    fillStyle: (colour, alpha) => graphics.fillStyle(colour, alpha),
    fillRect: (x, y, width, height) => graphics.fillRect(x * k, y * k, width * k, height * k),
    fillRoundedRect: (x, y, width, height, radius) =>
      graphics.fillRoundedRect(x * k, y * k, width * k, height * k, radius * k),
    fillCircle: (x, y, radius) => graphics.fillCircle(x * k, y * k, radius * k),
    fillEllipse: (x, y, width, height) => graphics.fillEllipse(x * k, y * k, width * k, height * k),
    fillTriangle: (x1, y1, x2, y2, x3, y3) => graphics.fillTriangle(x1 * k, y1 * k, x2 * k, y2 * k, x3 * k, y3 * k),
    fillPoints: (points: readonly ArtPoint[]) => {
      if (points.length < 3) return;
      graphics.beginPath().moveTo(points[0].x * k, points[0].y * k);
      for (let i = 1; i < points.length; i++) graphics.lineTo(points[i].x * k, points[i].y * k);
      graphics.closePath().fillPath();
    },
    lineStyle: (width, colour, alpha) => graphics.lineStyle(width * k, colour, alpha),
    lineBetween: (x1, y1, x2, y2) => graphics.lineBetween(x1 * k, y1 * k, x2 * k, y2 * k),
  };
}

export function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: (graphics: Phaser.GameObjects.Graphics) => void) {
  if (scene.textures.exists(key)) return;
  const graphics = scene.make.graphics({ add: false });
  draw(graphics);
  graphics.generateTexture(key, width, height);
  graphics.destroy();
}

export function queueArtOverrides(scene: Phaser.Scene): void {
  const availableIngredients = validIngredientNames(ingredientPngs);
  const availableBackgrounds = validBackgroundNames(backgroundPngs);
  const availableBackgroundSvgs = validBackgroundNames(backgroundSvgs);
  const availableIngredientSvgs = validIngredientSvgNames(ingredientSvgs);
  const availableProps = validPropSvgNames(propSvgs);
  const availableUi = validUiSvgNames(uiSvgs);
  const availableScenery = validScenerySvgNames(scenerySvgs);

  for (const id of availableIngredients) {
    const isIcon = id.endsWith('-icon');
    const ingredientId = isIcon ? id.slice(0, -5) : id;
    const key = isIcon ? iconPngKey(ingredientId) : bodyPngKey(ingredientId);
    scene.load.image(key, `assets/ingredients/${id}.png`);
  }
  for (const layer of availableBackgrounds) {
    scene.load.image(backgroundPngKey(layer), `assets/backgrounds/${layer}.png`);
  }
  for (const layer of availableBackgroundSvgs) {
    scene.load.svg(backgroundSvgKey(layer), `assets/backgrounds/${layer}.svg`, { scale: 1 });
  }

  const scale = WORLD_SCALE;
  for (const { id } of ROSTER) {
    const bodyName = availableIngredientSvgs.has(id) ? id : null;
    const iconName = availableIngredientSvgs.has(`${id}-icon`) ? `${id}-icon` : bodyName;
    if (bodyName) scene.load.svg(bodySvgKey(id), `assets/ingredients/${bodyName}.svg`, { scale });
    if (iconName) scene.load.svg(iconSvgKey(id), `assets/ingredients/${iconName}.svg`, { scale: 0.5 });
  }
  for (const name of availableProps) {
    scene.load.svg(propSvgKey(name), `assets/props/${name}.svg`, { scale });
  }
  for (const name of availableUi) {
    const key = uiSvgKey(name);
    scene.load.svg(key, `assets/ui/${name}.svg`, { scale: WORLD_SCALE });
  }
  for (const name of availableScenery) {
    scene.load.svg(scenerySvgKey(name), `assets/backgrounds/${name}.svg`, { scale: 1 });
  }
}

export function buildArtTextures(scene: Phaser.Scene): void {
  const k = WORLD_SCALE;

  // Bodies and icons are baked at 2x, so they stay sharp on the 1920x1080 canvas.
  // Everything that shows them still sizes them in the original 960x540 units.
  for (const { id } of ROSTER) {
    bake(scene, proceduralBodyKey(id), BODY_W * k, BODY_H * k, (graphics) => {
      drawIngredient(makePen(graphics), id, (BODY_W / 2) * k, BODY_H * k, k);
    });
    bake(scene, proceduralIconKey(id), 48 * k, 48 * k, (graphics) => {
      drawIngredient(makePen(graphics), id, 24 * k, 44 * k, 0.4 * k);
    });
  }

  bake(scene, EMBER_TEXTURE, 16 * k, 16 * k, (graphics) => {
    graphics.fillStyle(0xffc64a, 1).fillCircle(8 * k, 8 * k, 6 * k);
    graphics.fillStyle(0xfff1a3, 0.9).fillCircle(8 * k, 8 * k, 3 * k);
  });
  bake(scene, SMOKE_TEXTURE, 24 * k, 24 * k, (graphics) => {
    graphics.fillStyle(0x9b8583, 0.48).fillCircle(8 * k, 14 * k, 7 * k);
    graphics.fillStyle(0xc3aaa2, 0.34).fillCircle(15 * k, 9 * k, 7 * k);
    graphics.fillStyle(0x75686d, 0.3).fillCircle(13 * k, 17 * k, 5 * k);
  });

  bake(scene, CLOUD_TEXTURE, 240, 100, (graphics) => {
    graphics.fillStyle(0xffffff, 0.88);
    graphics.fillEllipse(68, 61, 110, 52).fillEllipse(116, 46, 92, 72).fillEllipse(164, 62, 104, 55);
    graphics.fillStyle(0xfff8e9, 0.75);
    graphics.fillEllipse(106, 34, 58, 38).fillEllipse(152, 49, 74, 34);
  });
  bake(scene, BIRD_TEXTURE, 128, 48, (graphics) => {
    graphics.lineStyle(5, 0x374c50, 1);
    graphics.lineBetween(8, 30, 20, 17);
    graphics.lineBetween(20, 17, 32, 30);
    graphics.lineBetween(32, 30, 44, 17);
    graphics.lineBetween(44, 17, 56, 30);
    graphics.lineBetween(72, 30, 84, 18);
    graphics.lineBetween(84, 18, 96, 30);
    graphics.lineBetween(96, 30, 108, 18);
    graphics.lineBetween(108, 18, 120, 30);
    graphics.fillStyle(0xf4f4d0, 1).fillCircle(31, 30, 3).fillCircle(95, 30, 3);
  });
  bake(scene, STALL_TEXTURE, 560, 440, (graphics) => {
    graphics.fillStyle(0x603b32, 1).fillTriangle(20, 116, 280, 20, 540, 116);
    graphics.fillStyle(0xc94f35, 1).fillTriangle(36, 112, 280, 28, 524, 112);
    graphics.fillStyle(0xbd6842, 1).fillRoundedRect(78, 118, 404, 278, 18);
    graphics.fillStyle(0xf1b85e, 1).fillRect(68, 195, 424, 48);
    graphics.fillStyle(0x895238, 1).fillRoundedRect(120, 242, 116, 148, 12);
    graphics.fillStyle(0x895238, 1).fillRoundedRect(320, 242, 120, 148, 12);
    graphics.fillStyle(0x9d5436, 1).fillEllipse(280, 352, 166, 142);
    graphics.fillStyle(0x3d2824, 1).fillEllipse(280, 350, 108, 88);
    graphics.fillStyle(0xff8e36, 1).fillEllipse(280, 360, 64, 46);
    graphics.fillStyle(0xffd36d, 1).fillEllipse(280, 367, 36, 26);
    graphics.lineStyle(9, 0x603b32, 1).lineBetween(78, 93, 482, 93);
    graphics.fillStyle(0xfff0c8, 1);
    for (let i = 0; i < 6; i++) graphics.fillTriangle(95 + i * 70, 96, 123 + i * 70, 96, 109 + i * 70, 140);
  });
  bake(scene, SHIMMER_TEXTURE, 90, 8, (graphics) => {
    graphics.fillStyle(0xeaffd7, 0.8).fillRoundedRect(0, 2, 90, 4, 2);
  });
  bake(scene, FLAG_TEXTURE, 36, 42, (graphics) => {
    graphics.fillStyle(0x4a2a1a, 1).fillTriangle(1, 0, 35, 0, 18, 41);
    graphics.fillStyle(0xffffff, 1).fillTriangle(4, 2, 32, 2, 18, 35);
  });
  bake(scene, LANTERN_TEXTURE, 72, 72, (graphics) => {
    graphics.fillStyle(0xffb544, 0.11).fillCircle(36, 36, 34);
    graphics.fillStyle(0xffd879, 0.2).fillCircle(36, 36, 23);
    graphics.fillStyle(0xfff1b3, 0.35).fillCircle(36, 36, 12);
  });

  addBirdFrames(scene, BIRD_TEXTURE);
  const loadedBird = scenerySvgKey('bird');
  if (scene.textures.exists(loadedBird)) addBirdFrames(scene, loadedBird);

  buildUiTextures(scene);
}

function addBirdFrames(scene: Phaser.Scene, key: string): void {
  const texture = scene.textures.get(key);
  if (!texture.has('flap-up')) texture.add('flap-up', 0, 0, 0, 64, 48);
  if (!texture.has('flap-down')) texture.add('flap-down', 0, 64, 0, 64, 48);
}

// Small vector HUD icons, drawn once at their final 1080p size.
function buildUiTextures(scene: Phaser.Scene): void {
  const INK = 0x3a1a12;

  const heart = (graphics: Phaser.GameObjects.Graphics, fill: number, shine: boolean) => {
    graphics.fillStyle(INK, 1);
    graphics.fillCircle(21, 22, 19).fillCircle(43, 22, 19);
    graphics.fillTriangle(3, 28, 61, 28, 32, 60);
    graphics.fillStyle(fill, 1);
    graphics.fillCircle(21, 22, 15).fillCircle(43, 22, 15);
    graphics.fillTriangle(7, 29, 57, 29, 32, 54);
    if (shine) graphics.fillStyle(0xffffff, 0.5).fillEllipse(16, 17, 9, 6);
  };
  bake(scene, UI_HEART, 64, 62, (graphics) => heart(graphics, 0xff4d5e, true));
  bake(scene, UI_HEART_EMPTY, 64, 62, (graphics) => heart(graphics, 0x4a3a40, false));

  const pip = (graphics: Phaser.GameObjects.Graphics, fill: number, shine: boolean) => {
    graphics.fillStyle(INK, 1).fillCircle(24, 24, 22);
    graphics.fillStyle(fill, 1).fillCircle(24, 24, 17);
    if (shine) graphics.fillStyle(0xffffff, 0.55).fillEllipse(18, 17, 10, 7);
  };
  bake(scene, UI_PIP, 48, 48, (graphics) => pip(graphics, 0xffc93c, true));
  bake(scene, UI_PIP_EMPTY, 48, 48, (graphics) => pip(graphics, 0x4a3a40, false));

  bake(scene, UI_ARROW, 132, 96, (graphics) => {
    graphics.fillStyle(INK, 1);
    graphics.fillRect(4, 26, 84, 44).fillTriangle(70, 4, 128, 48, 70, 92);
    graphics.fillStyle(0xffd60a, 1);
    graphics.fillRect(10, 32, 78, 32).fillTriangle(76, 14, 118, 48, 76, 82);
    graphics.fillStyle(0xffffff, 0.35).fillRect(12, 34, 70, 8);
  });
}

export function bodyTexture(scene: Phaser.Scene, id: string): string {
  return bodyArt(scene, id).key;
}

export function iconTexture(scene: Phaser.Scene, id: string): string {
  const selected = pickIconKey(id, ingredientPngs, ingredientSvgs);
  if (scene.textures.exists(selected)) return selected;

  const validPngs = validIngredientNames(ingredientPngs);
  const validSvgs = validIngredientSvgNames(ingredientSvgs);
  const fallbacks = [
    validPngs.has(`${id}-icon`) ? iconPngKey(id) : null,
    validPngs.has(id) ? bodyPngKey(id) : null,
    validSvgs.has(id) || validSvgs.has(`${id}-icon`) ? iconSvgKey(id) : null,
  ];
  return fallbacks.find((key): key is string => key !== null && scene.textures.exists(key)) ?? proceduralIconKey(id);
}

export function bodyArt(scene: Phaser.Scene, id: string): BodyArt {
  const selected = pickBodyKey(id, ingredientPngs, ingredientSvgs);
  if (scene.textures.exists(selected) && selected === bodySvgKey(id)) {
    const size = svgBodyDisplaySize();
    return { key: selected, ...size, originX: SVG_FEET.x / SVG_WIDTH, originY: SVG_FEET.y / SVG_HEIGHT, bakedFace: faceData(id) };
  }
  if (scene.textures.exists(selected)) return { key: selected, width: BODY_W, height: BODY_H, originX: 0.5, originY: 1, bakedFace: null };

  const svgKey = bodySvgKey(id);
  if (validIngredientSvgNames(ingredientSvgs).has(id) && scene.textures.exists(svgKey)) {
    const size = svgBodyDisplaySize();
    return { key: svgKey, ...size, originX: SVG_FEET.x / SVG_WIDTH, originY: SVG_FEET.y / SVG_HEIGHT, bakedFace: faceData(id) };
  }
  return { key: proceduralBodyKey(id), width: BODY_W, height: BODY_H, originX: 0.5, originY: 1, bakedFace: null };
}

export function propTexture(scene: Phaser.Scene, name: PropName): string | null {
  return validPropSvgNames(propSvgs).has(name) && scene.textures.exists(propSvgKey(name)) ? propSvgKey(name) : null;
}

export function uiTexture(scene: Phaser.Scene, name: UiName): string | null {
  const key = uiSvgKey(name);
  return validUiSvgNames(uiSvgs).has(name) && scene.textures.exists(key) ? key : null;
}

export function fitIcon(image: Phaser.GameObjects.Image, height: number): Phaser.GameObjects.Image {
  const aspect = image.height > 0 ? image.width / image.height : 1;
  image.setDisplaySize(height * aspect, height);
  return image;
}

export function backgroundTexture(scene: Phaser.Scene, layer: BackgroundLayer): string | null {
  const selected = pickBackground(layer, backgroundPngs, backgroundSvgs);
  return selected && scene.textures.exists(selected) ? selected : null;
}

export function sceneryTexture(scene: Phaser.Scene, name: SceneryName): string {
  const selected = scenerySvgKey(name);
  if (validScenerySvgNames(scenerySvgs).has(name) && scene.textures.exists(selected)) return selected;
  if (name === 'bird') return BIRD_TEXTURE;
  if (name === 'cloud') return CLOUD_TEXTURE;
  return STALL_TEXTURE;
}
