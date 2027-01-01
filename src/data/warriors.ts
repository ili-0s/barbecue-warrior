// The two playable human campers. Gameplay stats are identical across both;
// choosing Male or Female is purely cosmetic.

export type WarriorId = 'male' | 'female';

export interface WarriorLook {
  colour: number;
  accent: number;
  scale: number;
}

export interface WarriorDef {
  id: WarriorId;
  name: string;
  role: string;
  gear: string;
  look: WarriorLook;
}

export const WARRIORS: readonly WarriorDef[] = [
  {
    id: 'male',
    name: 'ARJUN',
    role: 'MALE CAMPER',
    gear: 'Field Jacket · Forged Katana · Camp Skewer',
    look: { colour: 0x3a4d3f, accent: 0xe85d38, scale: 1.08 },
  },
  {
    id: 'female',
    name: 'MAYA',
    role: 'FEMALE CAMPER',
    gear: 'Trail Parka · Forged Katana · Camp Skewer',
    look: { colour: 0x6b2e3e, accent: 0xe85d38, scale: 1.08 },
  },
];

export function isWarriorId(id: string): id is WarriorId {
  return id === 'male' || id === 'female';
}

export function getWarrior(id: string | undefined): WarriorDef {
  return WARRIORS.find((warrior) => warrior.id === id) ?? WARRIORS[0];
}
