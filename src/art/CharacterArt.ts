import { getIngredient } from '../data/roster';
import { getWarrior } from '../data/warriors';

export const SVG_WIDTH = 128;
export const SVG_HEIGHT = 160;
export const SVG_FEET = { x: 64, y: 152 };
export const SVG_DISPLAY_HEIGHT = 112;

export interface FaceData {
  leftEye: { x: number; y: number };
  rightEye: { x: number; y: number };
  eyeLidColour: number;
}

const FACE_DATA: Readonly<Record<string, FaceData>> = {
  paneer: { leftEye: { x: 60, y: 84 }, rightEye: { x: 82, y: 84 }, eyeLidColour: 0xb89a72 },
  capsicum: { leftEye: { x: 58, y: 84 }, rightEye: { x: 82, y: 84 }, eyeLidColour: 0x1b4d25 },
  onion: { leftEye: { x: 59, y: 92 }, rightEye: { x: 80, y: 92 }, eyeLidColour: 0x4b1f4c },
  tomato: { leftEye: { x: 58, y: 88 }, rightEye: { x: 82, y: 88 }, eyeLidColour: 0x8f1a1a },
  chicken_tikka: { leftEye: { x: 59, y: 84 }, rightEye: { x: 82, y: 84 }, eyeLidColour: 0x852912 },
  mushroom: { leftEye: { x: 59, y: 82 }, rightEye: { x: 81, y: 82 }, eyeLidColour: 0x2a1f36 },
  seekh_kebab: { leftEye: { x: 58, y: 74 }, rightEye: { x: 76, y: 74 }, eyeLidColour: 0x4f2314 },
  tandoori_prawn: { leftEye: { x: 64, y: 70 }, rightEye: { x: 84, y: 70 }, eyeLidColour: 0x992b18 },
  fish_tikka: { leftEye: { x: 59, y: 86 }, rightEye: { x: 81, y: 86 }, eyeLidColour: 0x8f4824 },
  green_chilli: { leftEye: { x: 59, y: 76 }, rightEye: { x: 75, y: 76 }, eyeLidColour: 0x144a1c },
};

const WARRIOR_FACE_DATA: Readonly<Record<string, FaceData>> = {
  male: { leftEye: { x: 62, y: 39 }, rightEye: { x: 76, y: 39 }, eyeLidColour: 0xd09b76 },
  female: { leftEye: { x: 62, y: 40 }, rightEye: { x: 76, y: 40 }, eyeLidColour: 0xd9a684 },
};

export interface PropLayout {
  width: number;
  height: number;
  originX: number;
  originY: number;
}

export const PROP_LAYOUT: Readonly<Record<'katana' | 'shoulder_skewer', PropLayout>> = {
  // Grip pivot sits snugly right behind the golden tsuba guard so the fist hugs the guard cleanly.
  katana: { width: 128, height: 29, originX: 34 / 196, originY: 24 / 44 },
  // Skewer origin sits at the wooden camp handle base; shaft rises diagonally behind the camping pack.
  shoulder_skewer: { width: 136, height: 24, originX: 20 / 180, originY: 0.5 },
};

// Articulated rig attachment points in local fighter units (feet = (0, 0)).
export const WARRIOR_RIG = {
  bodyCropRatio: 103 / SVG_HEIGHT, // crop below belt so articulated legs animate cleanly
  hipY: -35,
  backHipX: -9,
  frontHipX: 9,
  shoulderX: 11,
  shoulderY: -59,
  handLocalX: 17, // wrist/fist offset inside the articulated sword arm container
  handLocalY: 13,
  skewerX: -9,
  skewerY: -39,
  skewerAngle: -138,
  skewerChunkStart: 38,
  skewerChunkStep: 8.6,
};

export const ENEMY_RIG = {
  bodyCropRatio: 142 / SVG_HEIGHT, // crop right above the static oval feet so monster feet stride
  handX: 30,
  handY: -35,
  backFootX: -11,
  frontFootX: 11,
};

export function faceData(id: string): FaceData | null {
  return FACE_DATA[getIngredient(id).id] ?? null;
}

export function warriorFaceData(id: string): FaceData | null {
  return WARRIOR_FACE_DATA[getWarrior(id).id] ?? null;
}

export function svgToLocal(point: { x: number; y: number }, displayHeight = SVG_DISPLAY_HEIGHT) {
  const scale = displayHeight / SVG_HEIGHT;
  return { x: (point.x - SVG_FEET.x) * scale, y: (point.y - SVG_FEET.y) * scale };
}

export function svgBodyDisplaySize() {
  return { width: (SVG_WIDTH / SVG_HEIGHT) * SVG_DISPLAY_HEIGHT, height: SVG_DISPLAY_HEIGHT };
}
