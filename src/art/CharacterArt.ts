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
  paneer: { leftEye: { x: 71, y: 79 }, rightEye: { x: 87, y: 79 }, eyeLidColour: 0xf5e6c8 },
  capsicum: { leftEye: { x: 71, y: 75 }, rightEye: { x: 87, y: 75 }, eyeLidColour: 0x3f9b45 },
  onion: { leftEye: { x: 71, y: 74 }, rightEye: { x: 87, y: 74 }, eyeLidColour: 0xb565a7 },
  tomato: { leftEye: { x: 71, y: 78 }, rightEye: { x: 87, y: 78 }, eyeLidColour: 0xe5433a },
  chicken_tikka: { leftEye: { x: 71, y: 79 }, rightEye: { x: 87, y: 79 }, eyeLidColour: 0xd9622b },
  mushroom: { leftEye: { x: 71, y: 85 }, rightEye: { x: 87, y: 85 }, eyeLidColour: 0xd8c7b0 },
  seekh_kebab: { leftEye: { x: 71, y: 75 }, rightEye: { x: 87, y: 75 }, eyeLidColour: 0x8a5230 },
  tandoori_prawn: { leftEye: { x: 71, y: 79 }, rightEye: { x: 87, y: 79 }, eyeLidColour: 0xf08a5d },
  fish_tikka: { leftEye: { x: 71, y: 79 }, rightEye: { x: 87, y: 79 }, eyeLidColour: 0xf2b27a },
  green_chilli: { leftEye: { x: 71, y: 74 }, rightEye: { x: 87, y: 74 }, eyeLidColour: 0x1f7a2e },
};

export interface PropLayout {
  width: number;
  height: number;
  originX: number;
  originY: number;
}

export const PROP_LAYOUT: Readonly<Record<'fencing_sword' | 'shoulder_skewer', PropLayout>> = {
  fencing_sword: { width: 128, height: 40, originX: 14 / 160, originY: 0.5 },
  shoulder_skewer: { width: 130, height: 24, originX: 8 / 160, originY: 0.5 },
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