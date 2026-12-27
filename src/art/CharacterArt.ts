import { getIngredient } from '../data/roster';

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
  paneer: { leftEye: { x: 61, y: 88 }, rightEye: { x: 81, y: 88 }, eyeLidColour: 0xf5e6c8 },
  capsicum: { leftEye: { x: 60, y: 88 }, rightEye: { x: 80, y: 88 }, eyeLidColour: 0x3da842 },
  onion: { leftEye: { x: 60, y: 96 }, rightEye: { x: 78, y: 96 }, eyeLidColour: 0xbd62a9 },
  tomato: { leftEye: { x: 60, y: 94 }, rightEye: { x: 80, y: 94 }, eyeLidColour: 0xea3d33 },
  chicken_tikka: { leftEye: { x: 61, y: 88 }, rightEye: { x: 81, y: 88 }, eyeLidColour: 0xd95326 },
  mushroom: { leftEye: { x: 60, y: 74 }, rightEye: { x: 80, y: 74 }, eyeLidColour: 0xd9c2a3 },
  seekh_kebab: { leftEye: { x: 59, y: 76 }, rightEye: { x: 75, y: 76 }, eyeLidColour: 0x9e5a2f },
  tandoori_prawn: { leftEye: { x: 66, y: 72 }, rightEye: { x: 84, y: 72 }, eyeLidColour: 0xf27a46 },
  fish_tikka: { leftEye: { x: 60, y: 90 }, rightEye: { x: 80, y: 90 }, eyeLidColour: 0xf2a866 },
  green_chilli: { leftEye: { x: 60, y: 78 }, rightEye: { x: 74, y: 78 }, eyeLidColour: 0x1f8c30 },
};

export interface PropLayout {
  width: number;
  height: number;
  originX: number;
  originY: number;
}

export const PROP_LAYOUT: Readonly<Record<'fencing_sword' | 'shoulder_skewer', PropLayout>> = {
  fencing_sword: { width: 112, height: 35, originX: 26 / 180, originY: 0.5 },
  shoulder_skewer: { width: 138, height: 28, originX: 18 / 180, originY: 0.5 },
};

export function faceData(id: string): FaceData | null {
  return FACE_DATA[getIngredient(id).id] ?? null;
}

export function svgToLocal(point: { x: number; y: number }, displayHeight = SVG_DISPLAY_HEIGHT) {
  const scale = displayHeight / SVG_HEIGHT;
  return { x: (point.x - SVG_FEET.x) * scale, y: (point.y - SVG_FEET.y) * scale };
}

export function svgBodyDisplaySize() {
  return { width: (SVG_WIDTH / SVG_HEIGHT) * SVG_DISPLAY_HEIGHT, height: SVG_DISPLAY_HEIGHT };
}