// India's ten vegetarian skewer ingredients. Every enemy runs the same AI
// (src/combat/EnemyBrain.ts); these numbers are what make them feel different.
// Times are in milliseconds, speeds in pixels per second.

export interface IngredientStats {
  hp: number;
  moveSpeed: number;
  windupMs: number; // the red-flash warning before a thrust. Lower = harder
  lungeMs: number; // how long the thrust itself lasts
  lungeSpeed: number; // how fast it travels during the thrust
  recoverMs: number; // pause after a thrust
}

export interface IngredientLook {
  colour: number; // body
  accent: number; // trim, and the mini version threaded on the skewer
  scale: number; // 1 = the size of the player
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
    unlockAt: 0.55,
    stats: { hp: 4, moveSpeed: 130, windupMs: 620, lungeMs: 230, lungeSpeed: 350, recoverMs: 450 },
    look: { colour: 0xf5e6c8, accent: 0xd9b382, scale: 1 },
  },
  {
    id: 'capsicum',
    name: 'Capsicum',
    unlockAt: 0,
    stats: { hp: 3, moveSpeed: 125, windupMs: 720, lungeMs: 250, lungeSpeed: 320, recoverMs: 480 },
    look: { colour: 0x3f9b45, accent: 0x2a6b30, scale: 1 },
  },
  {
    id: 'onion',
    name: 'Onion',
    unlockAt: 0,
    stats: { hp: 2, moveSpeed: 135, windupMs: 740, lungeMs: 250, lungeSpeed: 320, recoverMs: 480 },
    look: { colour: 0xb565a7, accent: 0xe8c7e0, scale: 0.9 },
  },
  {
    id: 'tomato',
    name: 'Tomato',
    unlockAt: 0,
    stats: { hp: 2, moveSpeed: 120, windupMs: 800, lungeMs: 260, lungeSpeed: 300, recoverMs: 500 },
    look: { colour: 0xe5433a, accent: 0x4c9a3b, scale: 0.9 },
  },
  {
    id: 'potato',
    name: 'Potato',
    unlockAt: 0.35,
    stats: { hp: 5, moveSpeed: 95, windupMs: 820, lungeMs: 280, lungeSpeed: 280, recoverMs: 600 },
    look: { colour: 0xb98b56, accent: 0x8a6238, scale: 1.2 },
  },
  {
    id: 'mushroom',
    name: 'Mushroom',
    unlockAt: 0.15,
    stats: { hp: 2, moveSpeed: 150, windupMs: 660, lungeMs: 230, lungeSpeed: 340, recoverMs: 450 },
    look: { colour: 0xd8c7b0, accent: 0x8f7a63, scale: 0.85 },
  },
  {
    id: 'cauliflower',
    name: 'Cauliflower',
    unlockAt: 0.45,
    stats: { hp: 4, moveSpeed: 110, windupMs: 700, lungeMs: 250, lungeSpeed: 320, recoverMs: 520 },
    look: { colour: 0xf3f0e2, accent: 0x7fb069, scale: 1.15 },
  },
  {
    id: 'corn',
    name: 'Corn',
    unlockAt: 0.25,
    stats: { hp: 3, moveSpeed: 140, windupMs: 640, lungeMs: 230, lungeSpeed: 360, recoverMs: 450 },
    look: { colour: 0xf4c430, accent: 0x7fb03a, scale: 1 },
  },
  {
    id: 'pineapple',
    name: 'Pineapple',
    unlockAt: 0.65,
    stats: { hp: 6, moveSpeed: 100, windupMs: 680, lungeMs: 260, lungeSpeed: 340, recoverMs: 550 },
    look: { colour: 0xe0a526, accent: 0x3c8d40, scale: 1.3 },
  },
  {
    id: 'green-chilli',
    name: 'Green Chilli',
    unlockAt: 0.75,
    stats: { hp: 2, moveSpeed: 185, windupMs: 480, lungeMs: 190, lungeSpeed: 440, recoverMs: 380 },
    look: { colour: 0x58b947, accent: 0xc0392b, scale: 0.8 },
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
