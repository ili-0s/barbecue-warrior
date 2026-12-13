// Every number that changes how the game feels lives here.
// Change one, save, and the browser reloads with the new value.
// Times are in milliseconds (1000 = one second).

export const TUNING = {
  playerHealth: 3,
  enemyHealth: 5,

  // Your moves
  parryWindowMs: 250, // how long a parry stays active after a right click
  parryCooldownMs: 450, // penalty for a parry that caught nothing
  attackWindupMs: 100, // delay between a left click and the hit
  attackRecoverMs: 300, // you can't parry during this, so don't spam attack

  // Opponent moves
  enemyWaitMs: { min: 500, max: 1300 }, // pause between attacks
  enemyWindupMs: { min: 400, max: 900 }, // skewer raised; random, so no rhythm
  enemyLungeMs: 380, // your cue to parry. Lower = harder
  enemyRecoverMs: 350,
  enemyStunMs: 900, // your free hit after a parry

  // Special attack
  parriesForSpecial: 3,
  specialDamage: 3,
};
