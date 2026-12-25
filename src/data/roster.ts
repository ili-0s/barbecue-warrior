// India's ten skewer ingredients (veg and non-veg), listed easy to hard. Every
// enemy runs the same AI (src/combat/EnemyBrain.ts); these numbers are what
// make them feel different. Times are in milliseconds, speeds in pixels per second (canvas pixels, 1920x1080).

export interface IngredientStats {
  hp: number;
  moveSpeed: number;
  windupMs: number; // the red-flash warning before a thrust. Lower = harder
  lungeMs: number; // how long the thrust itself lasts
  lungeSpeed: number; // how fast it travels during the thrust
  recoverMs: number; // pause after a thrust
}

export type IngredientShape = 'block' | 'bulb' | 'round' | 'long' | 'curved' | 'wedge';

export interface IngredientLook {
  colour: number; // body
  accent: number; // trim, and the mini version threaded on the skewer
  scale: number; // 1 = the size of the player
  shape: IngredientShape; // a design cue for the ingredient's silhouette
}

export interface IngredientDef {
  id: string;
  name: string;
  unlockAt: number; // run difficulty (0..1) at which it starts to appear
  stats: IngredientStats;
  look: IngredientLook;
}

export const ROSTER: readonly IngredientDef[] = [
  {
    id: 'paneer',
    name: 'Paneer',
    unlockAt: 0,
    stats: { hp: 2, moveSpeed: 250, windupMs: 760, lungeMs: 250, lungeSpeed: 620, recoverMs: 500 },
    look: { colour: 0xf5e6c8, accent: 0xd9b382, scale: 1, shape: 'block' },
  },
  {
    id: 'capsicum',
    name: 'Capsicum',
    unlockAt: 0,
    stats: { hp: 3, moveSpeed: 240, windupMs: 740, lungeMs: 250, lungeSpeed: 640, recoverMs: 480 },
    look: { colour: 0x3f9b45, accent: 0x2a6b30, scale: 1.1, shape: 'bulb' },
  },
  {
    id: 'onion',
    name: 'Onion',
    unlockAt: 0,
    stats: { hp: 2, moveSpeed: 270, windupMs: 740, lungeMs: 250, lungeSpeed: 640, recoverMs: 480 },
    look: { colour: 0xb565a7, accent: 0xe8c7e0, scale: 0.95, shape: 'bulb' },
  },
  {
    id: 'tomato',
    name: 'Tomato',
    unlockAt: 0.12,
    stats: { hp: 3, moveSpeed: 260, windupMs: 700, lungeMs: 240, lungeSpeed: 660, recoverMs: 470 },
    look: { colour: 0xe5433a, accent: 0x4c9a3b, scale: 0.95, shape: 'round' },
  },
  {
    id: 'chicken_tikka',
    name: 'Chicken Tikka',
    unlockAt: 0.22,
    stats: { hp: 4, moveSpeed: 250, windupMs: 690, lungeMs: 240, lungeSpeed: 660, recoverMs: 480 },
    look: { colour: 0xd9622b, accent: 0x7a2e12, scale: 1.1, shape: 'block' },
  },
  {
    id: 'mushroom',
    name: 'Mushroom',
    unlockAt: 0.32,
    stats: { hp: 3, moveSpeed: 290, windupMs: 660, lungeMs: 230, lungeSpeed: 680, recoverMs: 450 },
    look: { colour: 0xd8c7b0, accent: 0x8f7a63, scale: 0.9, shape: 'bulb' },
  },
  {
    id: 'seekh_kebab',
    name: 'Seekh Kebab',
    unlockAt: 0.45,
    stats: { hp: 4, moveSpeed: 280, windupMs: 640, lungeMs: 230, lungeSpeed: 720, recoverMs: 450 },
    look: { colour: 0x8a5230, accent: 0x4a2a16, scale: 1.1, shape: 'long' },
  },
  {
    id: 'tandoori_prawn',
    name: 'Tandoori Prawn',
    unlockAt: 0.58,
    stats: { hp: 3, moveSpeed: 300, windupMs: 620, lungeMs: 220, lungeSpeed: 740, recoverMs: 430 },
    look: { colour: 0xf08a5d, accent: 0xc2452d, scale: 1, shape: 'curved' },
  },
  {
    id: 'fish_tikka',
    name: 'Fish Tikka',
    unlockAt: 0.7,
    stats: { hp: 5, moveSpeed: 270, windupMs: 600, lungeMs: 230, lungeSpeed: 720, recoverMs: 480 },
    look: { colour: 0xf2b27a, accent: 0x5f9a4a, scale: 1.1, shape: 'wedge' },
  },
  {
    id: 'green_chilli',
    name: 'Green Chilli',
    unlockAt: 0.82,
    stats: { hp: 2, moveSpeed: 370, windupMs: 480, lungeMs: 190, lungeSpeed: 880, recoverMs: 380 },
    look: { colour: 0x1f7a2e, accent: 0xc0392b, scale: 0.85, shape: 'long' },
  },
];

export function getIngredient(id: string): IngredientDef {
  return ROSTER.find((def) => def.id === id) ?? ROSTER[0];
}

// The ingredients that may spawn as enemies at this difficulty. Tougher ones
// join later in the run. The player's own ingredient never spawns.
export function spawnPool(difficulty: number, excludeId?: string): IngredientDef[] {
  return ROSTER.filter((def) => def.unlockAt <= difficulty && def.id !== excludeId);
}
