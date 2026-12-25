import { getIngredient } from '../data/roster';

export interface ArtPoint {
  x: number;
  y: number;
}

export interface Pen {
  fillStyle(colour: number, alpha?: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  fillRoundedRect(x: number, y: number, width: number, height: number, radius: number): void;
  fillCircle(x: number, y: number, radius: number): void;
  fillEllipse(x: number, y: number, width: number, height: number): void;
  fillTriangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void;
  fillPoints(points: readonly ArtPoint[]): void;
  lineStyle(width: number, colour: number, alpha?: number): void;
  lineBetween(x1: number, y1: number, x2: number, y2: number): void;
}

export const BODY_W = 96;
export const BODY_H = 112;

export const FACE_Y: Readonly<Record<string, number>> = {
  paneer: -62,
  capsicum: -63,
  onion: -61,
  tomato: -62,
  chicken_tikka: -62,
  mushroom: -57,
  seekh_kebab: -62,
  tandoori_prawn: -61,
  fish_tikka: -58,
  green_chilli: -63,
  generic: -62,
};

const CHAR = 0x3f261c;

function transformed(points: readonly (readonly [number, number])[], ox: number, oy: number, scale: number) {
  return points.map(([x, y]) => ({ x: ox + x * scale, y: oy + y * scale }));
}

function polygon(pen: Pen, colour: number, points: readonly (readonly [number, number])[], ox: number, oy: number, scale: number) {
  pen.fillStyle(colour);
  pen.fillPoints(transformed(points, ox, oy, scale));
}

function line(pen: Pen, colour: number, width: number, points: readonly (readonly [number, number])[], ox: number, oy: number, scale: number) {
  pen.lineStyle(width * scale, colour);
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    pen.lineBetween(ox + x1 * scale, oy + y1 * scale, ox + x2 * scale, oy + y2 * scale);
  }
}

export function drawIngredient(pen: Pen, id: string, ox: number, oy: number, scale = 1): void {
  const def = getIngredient(id);
  const body = def.look.colour;
  const accent = def.look.accent;

  if (def.id !== id) {
    pen.fillStyle(body);
    pen.fillRoundedRect(ox - 28 * scale, oy - 80 * scale, 56 * scale, 68 * scale, 10 * scale);
    line(pen, accent, 3, [[-15, -60], [15, -32]], ox, oy, scale);
    line(pen, accent, 3, [[15, -60], [-15, -32]], ox, oy, scale);
    return;
  }

  switch (def.id) {
    case 'paneer':
      polygon(pen, body, [[-30, -82], [8, -82], [31, -66], [31, -15], [-26, -15], [-33, -24]], ox, oy, scale);
      polygon(pen, 0xfff0d7, [[-30, -82], [8, -82], [31, -66], [-8, -65]], ox, oy, scale);
      polygon(pen, 0xd5b98d, [[-8, -65], [31, -66], [31, -15], [-8, -15]], ox, oy, scale);
      line(pen, CHAR, 3, [[-16, -58], [-12, -55], [-14, -51], [-10, -48]], ox, oy, scale);
      line(pen, CHAR, 3, [[14, -44], [10, -40], [13, -36]], ox, oy, scale);
      break;
    case 'capsicum':
      pen.fillStyle(body);
      pen.fillEllipse(ox - 18 * scale, oy - 55 * scale, 39 * scale, 65 * scale);
      pen.fillEllipse(ox, oy - 58 * scale, 42 * scale, 71 * scale);
      pen.fillEllipse(ox + 18 * scale, oy - 55 * scale, 39 * scale, 65 * scale);
      polygon(pen, accent, [[-10, -88], [-3, -102], [2, -88], [12, -94], [8, -80], [-7, -78]], ox, oy, scale);
      line(pen, 0x79c05e, 3, [[-19, -71], [-18, -50], [-12, -31]], ox, oy, scale);
      line(pen, 0x79c05e, 3, [[18, -70], [16, -48], [10, -31]], ox, oy, scale);
      break;
    case 'onion':
      polygon(pen, body, [[0, -99], [13, -84], [27, -72], [30, -52], [22, -32], [10, -17], [0, -10], [-10, -17], [-22, -32], [-30, -52], [-27, -72], [-13, -84]], ox, oy, scale);
      polygon(pen, accent, [[-4, -93], [0, -104], [4, -93], [14, -82], [8, -78], [0, -85], [-8, -78], [-14, -82]], ox, oy, scale);
      line(pen, 0xe7b4db, 2, [[-16, -70], [-11, -49], [-4, -29], [0, -16]], ox, oy, scale);
      line(pen, 0x874278, 2, [[16, -70], [11, -49], [4, -29]], ox, oy, scale);
      break;
    case 'tomato':
      pen.fillStyle(body);
      pen.fillEllipse(ox, oy - 53 * scale, 70 * scale, 68 * scale);
      polygon(pen, accent, [[0, -91], [5, -75], [20, -83], [14, -69], [29, -67], [13, -61], [18, -47], [3, -57], [-4, -43], [-7, -59], [-23, -55], [-13, -68], [-25, -78], [-9, -77]], ox, oy, scale);
      line(pen, 0xff8a70, 3, [[-21, -64], [-25, -52], [-21, -40]], ox, oy, scale);
      break;
    case 'chicken_tikka':
      polygon(pen, body, [[-34, -72], [-26, -85], [-12, -80], [-2, -92], [13, -82], [27, -85], [35, -68], [29, -52], [34, -38], [21, -27], [13, -13], [-4, -17], [-18, -12], [-30, -26], [-26, -42], [-36, -54]], ox, oy, scale);
      pen.fillStyle(accent);
      pen.fillEllipse(ox - 12 * scale, oy - 58 * scale, 9 * scale, 17 * scale);
      pen.fillEllipse(ox + 13 * scale, oy - 38 * scale, 8 * scale, 16 * scale);
      line(pen, 0xf1a25b, 3, [[-22, -52], [-14, -48], [-6, -52]], ox, oy, scale);
      line(pen, 0xf1a25b, 3, [[6, -68], [14, -64], [21, -68]], ox, oy, scale);
      break;
    case 'mushroom':
      pen.fillStyle(0xf0dfc8);
      pen.fillRoundedRect(ox - 13 * scale, oy - 54 * scale, 26 * scale, 45 * scale, 10 * scale);
      pen.fillStyle(body);
      pen.fillEllipse(ox, oy - 60 * scale, 69 * scale, 45 * scale);
      pen.fillStyle(accent);
      pen.fillCircle(ox - 19 * scale, oy - 65 * scale, 6 * scale);
      pen.fillCircle(ox + 4 * scale, oy - 75 * scale, 5 * scale);
      pen.fillCircle(ox + 22 * scale, oy - 58 * scale, 5 * scale);
      line(pen, 0xffffff, 3, [[-10, -43], [-8, -26], [-9, -17]], ox, oy, scale);
      break;
    case 'seekh_kebab':
      pen.fillStyle(body);
      pen.fillRoundedRect(ox - 16 * scale, oy - 96 * scale, 32 * scale, 88 * scale, 15 * scale);
      line(pen, 0x53301d, 3, [[-9, -83], [-6, -70], [-9, -57], [-6, -44], [-9, -30], [-6, -17]], ox, oy, scale);
      line(pen, 0xc07b45, 2, [[7, -82], [10, -67], [7, -54], [10, -40], [7, -25]], ox, oy, scale);
      break;
    case 'tandoori_prawn':
      pen.fillStyle(body);
      pen.fillEllipse(ox - 9 * scale, oy - 59 * scale, 31 * scale, 32 * scale);
      pen.fillEllipse(ox + 5 * scale, oy - 42 * scale, 31 * scale, 31 * scale);
      pen.fillEllipse(ox + 2 * scale, oy - 25 * scale, 29 * scale, 28 * scale);
      pen.fillEllipse(ox - 13 * scale, oy - 17 * scale, 20 * scale, 19 * scale);
      polygon(pen, accent, [[-20, -10], [-37, -2], [-28, -22], [-16, -30]], ox, oy, scale);
      line(pen, 0xffd0a6, 2, [[-12, -68], [4, -61], [16, -49], [17, -34]], ox, oy, scale);
      line(pen, 0x8e3727, 2, [[-14, -48], [0, -42], [13, -29]], ox, oy, scale);
      break;
    case 'fish_tikka':
      polygon(pen, body, [[-37, -61], [-18, -81], [8, -83], [34, -66], [18, -49], [34, -29], [7, -19], [-20, -25], [-38, -41]], ox, oy, scale);
      polygon(pen, accent, [[-18, -49], [-32, -31], [-11, -35], [0, -46]], ox, oy, scale);
      pen.fillStyle(0x78a45c);
      pen.fillTriangle(2 * scale + ox, -80 * scale + oy, 14 * scale + ox, -94 * scale + oy, 19 * scale + ox, -74 * scale + oy);
      pen.fillCircle(ox + 22 * scale, oy - 60 * scale, 3 * scale);
      line(pen, 0xd17c50, 2, [[-12, -63], [1, -56], [12, -51]], ox, oy, scale);
      break;
    case 'green_chilli':
      polygon(pen, body, [[-3, -101], [7, -91], [3, -79], [9, -65], [4, -49], [6, -33], [-1, -17], [-7, -8], [-12, -14], [-8, -30], [-11, -46], [-7, -62], [-10, -78], [-5, -91]], ox, oy, scale);
      polygon(pen, accent, [[-4, -95], [-13, -101], [-7, -89], [-2, -86]], ox, oy, scale);
      line(pen, 0x77bd47, 2, [[0, -81], [-2, -63], [0, -45], [-4, -27]], ox, oy, scale);
      break;
    default:
      pen.fillStyle(body);
      pen.fillRoundedRect(ox - 28 * scale, oy - 80 * scale, 56 * scale, 68 * scale, 10 * scale);
      line(pen, accent, 3, [[-15, -60], [15, -32]], ox, oy, scale);
      line(pen, accent, 3, [[15, -60], [-15, -32]], ox, oy, scale);
  }
}