// Every number that changes how the game feels lives here.
// Change one, save, and the browser reloads with the new value.
// Times are in milliseconds (1000 = one second), distances in pixels.

export const TUNING = {
  playerHealth: 3,
  enemyHealth: 5,

  // Your moves
  parryWindowMs: 250, // how long a parry stays active after a right click
  parryCooldownMs: 450, // penalty for a parry that caught nothing
  attackWindupMs: 100, // delay between a left click and the hit
  attackRecoverMs: 300, // you can't parry or walk during this

  // Movement (speeds are pixels per second)
  walkSpeed: 260,
  jumpSpeed: 700, // higher = higher jump
  gravity: 2200, // higher = faster fall
  jumpClearance: 35, // how high your feet must be to clear a low attack
  enemyWalkSpeed: 150,

  // Distances, measured between the centres of the two fighters
  reach: 260, // furthest distance at which a hit lands
  enemyDistance: 210, // where the opponent likes to stand
  minGap: 110, // fighters can't get closer than this
  lungeStep: 80, // how far the opponent steps in as it thrusts

  // Opponent moves
  enemyWaitMs: { min: 500, max: 1300 }, // pause between attacks
  enemyWindupMs: { min: 400, max: 900 }, // skewer raised; random, so no rhythm
  enemyLungeMs: 450, // your cue to parry, duck or jump. Lower = harder
  enemyRecoverMs: 350,
  enemyStunMs: 900, // your free hit after a parry
  dodgeOpeningMs: 600, // your free hit after ducking, jumping or backing off

  // Special attack
  parriesForSpecial: 3,
  specialDamage: 3,
};

// The area the fight happens in.
export const ARENA = {
  groundY: 400,
  minX: 60,
  maxX: 900,
};

// The booth loop around a run: Home, Character, Results and Leaderboard.
export const BOOTH = {
  idleResetMs: 30000, // Results, Leaderboard, Character and Pause go back to Home after this long untouched
  endRunPauseMs: 1800, // the "TIME'S UP" banner stays this long before Results appears
  boardRows: 10,
};

// Everything below belongs to the side-scrolling brawler (BrawlerScene).
// The duel above does not read any of it.
export const BRAWLER = {
  roundDurationMs: 120000, // one run lasts exactly two minutes

  // The screen, and the strip of floor fighters can walk on
  viewWidth: 960,
  viewHeight: 540,
  floorMinY: 340, // furthest from the camera (top of the floor band)
  floorMaxY: 495, // closest to the camera (bottom of the floor band)

  // Camera
  cameraAnchorX: 340, // where the player sits on screen once the camera follows
  cameraFollowRate: 8, // higher = the camera catches up faster
  leftMargin: 50, // the player can't walk closer than this to the left screen edge
  rightMargin: 40,

  // Player
  playerHealth: 5,
  walkSpeedX: 280, // pixels per second
  walkSpeedY: 190,
  hurtMs: 220, // you are knocked out of your move for this long
  hurtInvulnMs: 800, // no second hit can land during this

  // Hit detection: a hit needs BOTH distances to be small enough
  reach: 150, // sideways distance of your normal strike
  laneTolerance: 34, // how far apart in depth two fighters can be and still connect

  // Strike
  strikeWindupMs: 90, // delay between the click and the hit
  strikeRecoverMs: 220, // you can't walk, strike or parry during this
  strikeDamage: 1,
  stunnedDamage: 2, // strikes hurt more against a stunned (parried) enemy
  hitKnockback: 16,

  // Parry
  parryWindowMs: 260, // how long a parry stays active after the click
  parryCooldownMs: 420, // penalty for a parry that caught nothing

  // Special attack: the Skewer Lunge
  parriesForSpecial: 3,
  specialDamage: 4,
  specialReach: 380,
  specialLaneTolerance: 48,
  specialLungeMs: 180,
  specialLungeSpeed: 700,

  // Enemies (per-ingredient numbers live in src/data/roster.ts)
  enemyReach: 115, // sideways distance of an enemy thrust, measured as it ends
  enemyStunMs: 1100, // your free hits after a parry
  enemyHurtMs: 200, // flinch after being struck
  enemyDeathMs: 260,
  enemySeparation: 56, // enemies push apart when closer than this
  maxAttackers: 2, // attack tokens: at most this many enemies attack at once
  attackGapMs: 450, // two enemies never start a windup closer together than this
  windupSpeedup: 0.3, // by the end of the run windups are this much shorter
  minWindupMs: 320,

  // Crowd AI. Enemies without a token keep to a flank spot near the player.
  ai: {
    flankDistance: { min: 210, max: 320 }, // sideways gap kept while waiting
    flankLaneOffset: { min: 55, max: 110 }, // depth gap kept while waiting
    flankSpeedScale: 0.7, // waiting enemies stroll rather than run
    flankRepositionMs: { min: 1100, max: 2200 }, // how often they pick a new spot
    flankSwitchSideChance: 0.25,
    attackWaitMs: { min: 500, max: 1800 }, // pause before asking for a token
    strikeDistance: 120, // where a token holder wants to stand
    strikeRange: 150, // it winds up once it is this close...
    strikeLaneAlign: 14, // ...and this well lined up in depth
    hurryDistance: 380, // enemies further than this from where they want to be run...
    hurrySpeedScale: 2.2, // ...this much faster, so nobody is left behind
  },

  // Waves. A new wave arrives when you walk spawnAdvancePx past the last one,
  // OR spawnIntervalMs after it, so holding D or standing still both lose.
  waveSize: { min: 2, max: 3 },
  maxAliveEnemies: 5, // never more than this many enemies at once
  spawnAdvancePx: 420, // walk this far right past the last spawn to trigger the next
  spawnIntervalMs: 6500, // ...or wait this long since the last spawn
  spawnEmptyDelayMs: 1500, // with nobody alive, the next wave comes after this pause
  offscreenMarginPx: 220, // an enemy this far behind the camera is moved back ahead
  spawnAheadPx: 70, // enemies appear this far beyond the right screen edge
  spawnSpacingPx: 80,

  // Ingredient pickups
  pickupBlinkMs: 3500,
  pickupDespawnMs: 5000,
  pickupRadiusX: 42,
  pickupRadiusY: 26,
  healEveryPickups: 3, // every 3rd ingredient collected...
  healAmount: 1, // ...gives this much health back
  skewerVisualCap: 10, // most ingredients drawn on the shoulder skewer; the HUD has the real count
};

// Game feel: hit-stop, camera shake, floating text and sound.
export const FEEL = {
  hitStopMs: { parry: 95, kill: 75, hit: 35, hurt: 60 }, // the action freezes this long
  shake: {
    parry: { ms: 110, intensity: 0.004 },
    kill: { ms: 100, intensity: 0.0035 },
    hurt: { ms: 160, intensity: 0.007 },
    special: { ms: 150, intensity: 0.006 },
  },
  skewerPop: { ms: 260, overshoot: 1.9, bounceDeg: 7, bounceMs: 150 }, // new chunk pops on, skewer bobs
  floatText: {
    poolSize: 10,
    lifeMs: 950,
    risePx: 58,
    popMs: 150,
    fadeMs: 320,
    fontSize: 26,
    headY: -150, // above the fighter's feet
    stackGapPx: 28, // a second label at the same spot sits this much higher
  },
  sound: { master: 0.5 },
};

export const ART = {
  parallax: { sky: 0, buildings: 0.14, stalls: 0.48, floor: 1 },
  stringLights: { swayAmplitude: 5, swayPeriodMs: 2100 },
  embers: {
    poolSize: 22,
    spawnEveryMs: 170,
    lifetimeMs: 1350,
    lifetimeVariance: 0.28,
    speedY: -42,
    speedVariance: 0.28,
    driftX: 24,
    spinSpeed: 0.8,
    minScale: 0.6,
    maxScale: 1.15,
    alpha: 0.9,
  },
  smoke: {
    poolSize: 10,
    spawnEveryMs: 420,
    lifetimeMs: 2600,
    lifetimeVariance: 0.28,
    speedY: -22,
    speedVariance: 0.28,
    driftX: 8,
    spinSpeed: 0.8,
    minScale: 0.7,
    maxScale: 1.3,
    scaleGrowth: 0.8,
    alpha: 0.45,
  },
};
