import Phaser from 'phaser';
import { ART, CANVAS, RENDER_SCALE, WORLD_SCALE } from '../config';
import { ROSTER } from '../data/roster';
import { isWarriorId, WARRIORS } from '../data/warriors';
import { BODY_H, BODY_W, drawIngredient, type ArtPoint, type Pen } from './IngredientArt';
import { faceData, svgBodyDisplaySize, SVG_FEET, SVG_HEIGHT, SVG_WIDTH, warriorFaceData, type FaceData } from './CharacterArt';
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
  type BackgroundLayer,
  type PropName,
  type SceneryName,
  type UiName,
} from './overrides';
import {
  backgroundPngs,
  backgroundSvgs,
  ingredientPngs,
  ingredientSvgs,
  propSvgs,
  scenerySvgs,
  uiSvgs,
  warriorPngs,
  warriorSvgs,
} from 'virtual:art-overrides';

export const EMBER_TEXTURE = 'art-particle-ember';
export const SMOKE_TEXTURE = 'art-particle-smoke';
export const FIREFLY_TEXTURE = 'art-particle-firefly';
export const DUST_TEXTURE = 'art-particle-dust';
export const PARRY_SPARK_TEXTURE = 'art-particle-parry-spark';
export const CLOUD_TEXTURE = 'scenery-cloud-fallback';
export const BIRD_TEXTURE = 'scenery-bird-fallback';
export const CAMPER_TEXTURE = 'scenery-camper-fallback';
export const SHIMMER_TEXTURE = 'scenery-river-shimmer';
export const BULB_TEXTURE = 'scenery-camp-bulb';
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
  const availableWarriors = validWarriorNames(warriorPngs);
  const availableWarriorSvgs = validWarriorNames(warriorSvgs);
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
  for (const id of availableWarriors) {
    const warriorId = id.endsWith('-icon') ? id.slice(0, -5) : id;
    scene.load.image(warriorBodyPngKey(warriorId), `assets/warriors/${id}.png`);
  }
  for (const layer of availableBackgrounds) {
    scene.load.image(backgroundPngKey(layer), `assets/backgrounds/${layer}.png`);
  }
  for (const layer of availableBackgroundSvgs) {
    scene.load.svg(backgroundSvgKey(layer), `assets/backgrounds/${layer}.svg`, {
      width: Math.round(CANVAS.width * RENDER_SCALE),
      height: Math.round(CANVAS.height * RENDER_SCALE),
    });
  }

  const scale = WORLD_SCALE * RENDER_SCALE;
  for (const { id } of ROSTER) {
    const bodyName = availableIngredientSvgs.has(id) ? id : null;
    const iconName = availableIngredientSvgs.has(`${id}-icon`) ? `${id}-icon` : bodyName;
    if (bodyName) scene.load.svg(bodySvgKey(id), `assets/ingredients/${bodyName}.svg`, { scale });
    if (iconName) scene.load.svg(iconSvgKey(id), `assets/ingredients/${iconName}.svg`, { scale: 0.7 });
  }
  for (const { id } of WARRIORS) {
    if (availableWarriorSvgs.has(id)) {
      scene.load.svg(warriorBodySvgKey(id), `assets/warriors/${id}.svg`, { scale: scale * 1.1 });
      scene.load.svg(warriorIconSvgKey(id), `assets/warriors/${id}.svg`, { scale: 0.75 });
    }
  }
  for (const name of availableProps) {
    scene.load.svg(propSvgKey(name), `assets/props/${name}.svg`, { scale });
  }
  for (const name of availableUi) {
    scene.load.svg(uiSvgKey(name), `assets/ui/${name}.svg`, { scale });
  }
  for (const name of availableScenery) {
    const size =
      name === 'camper_van'
        ? { width: Math.round(ART.stall.width * RENDER_SCALE), height: Math.round(ART.stall.height * RENDER_SCALE) }
        : name === 'cloud'
          ? { width: Math.round(ART.clouds.width * RENDER_SCALE), height: Math.round(ART.clouds.height * RENDER_SCALE) }
          : { scale: RENDER_SCALE };
    scene.load.svg(scenerySvgKey(name), `assets/backgrounds/${name}.svg`, size);
  }
}

export function buildArtTextures(scene: Phaser.Scene): void {
  const k = WORLD_SCALE;

  // Bake procedural fallbacks only when no PNG or SVG texture loaded.
  for (const { id } of ROSTER) {
    const hasBody = scene.textures.exists(bodyPngKey(id)) || scene.textures.exists(bodySvgKey(id));
    if (!hasBody) {
      bake(scene, proceduralBodyKey(id), Math.round(BODY_W * k), Math.round(BODY_H * k), (graphics) => {
        drawIngredient(makePen(graphics), id, (BODY_W / 2) * k, BODY_H * k, k);
      });
    }
    const hasIcon =
      scene.textures.exists(iconPngKey(id)) ||
      scene.textures.exists(bodyPngKey(id)) ||
      scene.textures.exists(iconSvgKey(id));
    if (!hasIcon) {
      bake(scene, proceduralIconKey(id), Math.round(48 * k), Math.round(48 * k), (graphics) => {
        drawIngredient(makePen(graphics), id, 24 * k, 44 * k, 0.4 * k);
      });
    }
  }

  for (const warrior of WARRIORS) {
    const hasWarrior = scene.textures.exists(warriorBodyPngKey(warrior.id)) || scene.textures.exists(warriorBodySvgKey(warrior.id));
    if (!hasWarrior) {
      bake(scene, warriorProceduralBodyKey(warrior.id), Math.round(BODY_W * k), Math.round(BODY_H * k), (g) => {
        g.fillStyle(warrior.look.colour, 1).fillRoundedRect(26 * k, 46 * k, 44 * k, 44 * k, 10 * k);
        g.fillStyle(0xd9a684, 1).fillCircle(48 * k, 30 * k, 16 * k);
        g.fillStyle(0x1f2430, 1).fillRect(32 * k, 88 * k, 13 * k, 22 * k).fillRect(51 * k, 88 * k, 13 * k, 22 * k);
      });
    }
  }

  bake(scene, EMBER_TEXTURE, Math.round(16 * k), Math.round(16 * k), (graphics) => {
    graphics.fillStyle(0xff6b2b, 0.95).fillCircle(8 * k, 8 * k, 6 * k);
    graphics.fillStyle(0xffe082, 0.95).fillCircle(8 * k, 8 * k, 3 * k);
  });
  bake(scene, SMOKE_TEXTURE, Math.round(24 * k), Math.round(24 * k), (graphics) => {
    graphics.fillStyle(0x4b556b, 0.4).fillCircle(8 * k, 14 * k, 7 * k);
    graphics.fillStyle(0x707c96, 0.28).fillCircle(15 * k, 9 * k, 7 * k);
    graphics.fillStyle(0x2e3647, 0.25).fillCircle(13 * k, 17 * k, 5 * k);
  });
  bake(scene, FIREFLY_TEXTURE, 16, 16, (graphics) => {
    graphics.fillStyle(0xa3e635, 0.22).fillCircle(8, 8, 7);
    graphics.fillStyle(0xd9f99d, 0.65).fillCircle(8, 8, 3.8);
    graphics.fillStyle(0xffffff, 0.95).fillCircle(8, 8, 1.8);
  });
  bake(scene, DUST_TEXTURE, 24, 24, (graphics) => {
    graphics.fillStyle(0x94a3b8, 0.28).fillCircle(12, 13, 9);
    graphics.fillStyle(0xcbd5e1, 0.35).fillCircle(9, 11, 6);
    graphics.fillStyle(0x64748b, 0.24).fillCircle(16, 14, 5.5);
  });
  bake(scene, PARRY_SPARK_TEXTURE, 64, 64, (graphics) => {
    graphics.fillStyle(0x38bdf8, 0.28).fillCircle(32, 32, 26);
    graphics.fillStyle(0x7dd3fc, 0.9);
    graphics.fillTriangle(32, 2, 36, 32, 28, 32).fillTriangle(32, 62, 36, 32, 28, 32);
    graphics.fillTriangle(2, 32, 32, 36, 32, 28).fillTriangle(62, 32, 32, 36, 32, 28);
    graphics.fillStyle(0xffffff, 1).fillCircle(32, 32, 7);
  });

  if (!scene.textures.exists(scenerySvgKey('cloud'))) {
    bake(scene, CLOUD_TEXTURE, 184, 74, (graphics) => {
      graphics.fillStyle(0x192a42, 0.68);
      graphics.fillEllipse(52, 44, 82, 34).fillEllipse(92, 34, 72, 46).fillEllipse(132, 44, 78, 34);
      graphics.fillStyle(0x3a5478, 0.35);
      graphics.fillEllipse(86, 26, 52, 22);
    });
  }
  const loadedBird = scenerySvgKey('bird');
  if (scene.textures.exists(loadedBird)) {
    addBirdFrames(scene, loadedBird);
  } else {
    bake(scene, BIRD_TEXTURE, 128, 48, (graphics) => {
      graphics.fillStyle(0x0b101d, 1);
      graphics.fillTriangle(8, 14, 32, 28, 56, 14);
      graphics.fillTriangle(72, 32, 96, 18, 120, 32);
      graphics.fillStyle(0xfef08a, 1).fillCircle(30, 25, 2).fillCircle(34, 25, 2).fillCircle(94, 23, 2).fillCircle(98, 23, 2);
    });
    addBirdFrames(scene, BIRD_TEXTURE);
  }
  if (!scene.textures.exists(scenerySvgKey('camper_van'))) {
    bake(scene, CAMPER_TEXTURE, 440, 293, (graphics) => {
      graphics.fillStyle(0x1e2b2f, 1).fillRoundedRect(120, 90, 280, 130, 18);
      graphics.fillStyle(0xf59e0b, 0.85).fillRoundedRect(150, 114, 70, 44, 6).fillRoundedRect(240, 114, 80, 44, 6);
      graphics.fillStyle(0x0e1318, 1).fillCircle(175, 224, 26).fillCircle(335, 224, 26);
    });
  }
  bake(scene, SHIMMER_TEXTURE, 64, 6, (graphics) => {
    graphics.fillStyle(0x9ec5e8, 0.65).fillRoundedRect(0, 1, 64, 4, 2);
  });
  bake(scene, BULB_TEXTURE, 18, 24, (graphics) => {
    graphics.fillStyle(0x1e2633, 1).fillRect(7, 0, 4, 6);
    graphics.fillStyle(0xffb74d, 0.35).fillCircle(9, 14, 8);
    graphics.fillStyle(0xfff3c4, 1).fillCircle(9, 14, 4.5);
  });
  bake(scene, LANTERN_TEXTURE, 64, 64, (graphics) => {
    graphics.fillStyle(0xff7a29, 0.1).fillCircle(32, 32, 31);
    graphics.fillStyle(0xffb347, 0.22).fillCircle(32, 32, 20);
    graphics.fillStyle(0xffe8a3, 0.42).fillCircle(32, 32, 10);
  });

  buildUiTextures(scene);
}

function addBirdFrames(scene: Phaser.Scene, key: string): void {
  const texture = scene.textures.get(key);
  const source = texture.getSourceImage() as { width?: number; height?: number } | null;
  const halfW = Math.floor((source?.width ?? 128) / 2);
  const h = Math.floor(source?.height ?? 48);
  if (!texture.has('flap-up')) texture.add('flap-up', 0, 0, 0, halfW, h);
  if (!texture.has('flap-down')) texture.add('flap-down', 0, halfW, 0, halfW, h);
}

function buildUiTextures(scene: Phaser.Scene): void {
  const INK = 0x0b0f18;

  const heart = (graphics: Phaser.GameObjects.Graphics, fill: number, shine: boolean) => {
    graphics.fillStyle(INK, 1);
    graphics.fillCircle(21, 22, 19).fillCircle(43, 22, 19);
    graphics.fillTriangle(3, 28, 61, 28, 32, 60);
    graphics.fillStyle(fill, 1);
    graphics.fillCircle(21, 22, 15).fillCircle(43, 22, 15);
    graphics.fillTriangle(7, 29, 57, 29, 32, 54);
    if (shine) graphics.fillStyle(0xffffff, 0.38).fillEllipse(16, 17, 9, 6);
  };
  bake(scene, UI_HEART, 64, 62, (graphics) => heart(graphics, 0xe63946, true));
  bake(scene, UI_HEART_EMPTY, 64, 62, (graphics) => heart(graphics, 0x262e3d, false));

  const pip = (graphics: Phaser.GameObjects.Graphics, fill: number, shine: boolean) => {
    graphics.fillStyle(INK, 1).fillCircle(24, 24, 22);
    graphics.fillStyle(fill, 1).fillCircle(24, 24, 17);
    if (shine) graphics.fillStyle(0xffffff, 0.45).fillEllipse(18, 17, 10, 7);
  };
  bake(scene, UI_PIP, 48, 48, (graphics) => pip(graphics, 0xf97316, true));
  bake(scene, UI_PIP_EMPTY, 48, 48, (graphics) => pip(graphics, 0x242c3c, false));

  bake(scene, UI_ARROW, 132, 96, (graphics) => {
    graphics.fillStyle(INK, 1);
    graphics.fillRect(4, 26, 84, 44).fillTriangle(70, 4, 128, 48, 70, 92);
    graphics.fillStyle(0xf97316, 1);
    graphics.fillRect(10, 32, 78, 32).fillTriangle(76, 14, 118, 48, 76, 82);
    graphics.fillStyle(0xffffff, 0.25).fillRect(12, 34, 70, 8);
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

export function warriorIconTexture(scene: Phaser.Scene, id: string): string {
  if (!isWarriorId(id)) return iconTexture(scene, id);
  const selected = pickWarriorIconKey(id, warriorPngs, warriorSvgs);
  if (scene.textures.exists(selected)) return selected;
  const fallback = warriorBodySvgKey(id);
  if (scene.textures.exists(fallback)) return fallback;
  return warriorProceduralBodyKey(id);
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

export function warriorBodyArt(scene: Phaser.Scene, id: string): BodyArt {
  const selected = pickWarriorBodyKey(id, warriorPngs, warriorSvgs);
  if (scene.textures.exists(selected) && selected === warriorBodySvgKey(id)) {
    const size = svgBodyDisplaySize();
    return { key: selected, ...size, originX: SVG_FEET.x / SVG_WIDTH, originY: SVG_FEET.y / SVG_HEIGHT, bakedFace: warriorFaceData(id) };
  }
  if (scene.textures.exists(selected)) return { key: selected, width: BODY_W, height: BODY_H, originX: 0.5, originY: 1, bakedFace: null };

  const svgKey = warriorBodySvgKey(id);
  if (validWarriorNames(warriorSvgs).has(id) && scene.textures.exists(svgKey)) {
    const size = svgBodyDisplaySize();
    return { key: svgKey, ...size, originX: SVG_FEET.x / SVG_WIDTH, originY: SVG_FEET.y / SVG_HEIGHT, bakedFace: warriorFaceData(id) };
  }
  return { key: warriorProceduralBodyKey(id), width: BODY_W, height: BODY_H, originX: 0.5, originY: 1, bakedFace: null };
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
  return CAMPER_TEXTURE;
}
