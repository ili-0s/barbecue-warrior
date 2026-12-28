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

// The brawler is laid out for a 1280x720 canvas (4/3 of the original 960x540
// design), which keeps 16:9 HD sharpness while maintaining steady 60 fps.
// Distances and speeds below are in canvas pixels; timings are unchanged.
// The duel above is still laid out at 960x540 and is zoomed to fit (see DuelScene).
export const CANVAS = { width: 1280, height: 720 };
export const WORLD_SCALE = 4 / 3; // characters and props are drawn this much bigger than their 960x540 design

// Text is rendered at up to 2x the canvas resolution, so it stays crisp when the
// 1280x720 canvas is scaled to fit larger displays.
export const TEXT_RESOLUTION = Math.min(typeof window === 'undefined' ? 1.5 : window.devicePixelRatio || 1.5, 2);

// Everything below belongs to the side-scrolling brawler (BrawlerScene).
// The duel above does not read any of it.
export const BRAWLER = {
  roundDurationMs: 120000, // one run lasts exactly two minutes

  // The screen, and the strip of floor fighters can walk on
  viewWidth: CANVAS.width,
  viewHeight: CANVAS.height,
  floorMinY: 453, // furthest from the camera (top of the floor band)
  floorMaxY: 660, // closest to the camera (bottom of the floor band)
  playerStartX: 293,

  // Camera
  cameraAnchorX: 453, // where the player sits on screen once the camera follows
  cameraFollowRate: 8, // higher = the camera catches up faster
  leftMargin: 67, // the player can't walk closer than this to the left screen edge
  rightMargin: 53,

  // Player
  playerHealth: 5,
  walkSpeedX: 373, // pixels per second
  walkSpeedY: 253,
  hurtMs: 220, // you are knocked out of your move for this long
  hurtInvulnMs: 800, // no second hit can land during this

  // Hit detection: a hit needs BOTH distances to be small enough
  reach: 200, // sideways distance of your normal strike
  laneTolerance: 45, // how far apart in depth two fighters can be and still connect

  // Strike
  strikeWindupMs: 90, // delay between the click and the hit
  strikeRecoverMs: 220, // you can't walk, strike or parry during this
  strikeDamage: 1,
  stunnedDamage: 2, // strikes hurt more against a stunned (parried) enemy
  hitKnockback: 21,

  // Parry
  parryWindowMs: 260, // how long a parry stays active after the click
  parryCooldownMs: 420, // penalty for a parry that caught nothing

  // Special attack: the Skewer Lunge
  parriesForSpecial: 3,
  specialDamage: 4,
  specialReach: 507,
  specialLaneTolerance: 64,
  specialLungeMs: 180,
  specialLungeSpeed: 933,

  // Enemies (per-ingredient numbers live in src/data/roster.ts)
  enemyReach: 153, // sideways distance of an enemy thrust, measured as it ends
  enemyStunMs: 1100, // your free hits after a parry
  enemyHurtMs: 200, // flinch after being struck
  enemyDeathMs: 260,
  enemySeparation: 75, // enemies push apart when closer than this
  maxAttackers: 2, // attack tokens: at most this many enemies attack at once
  attackGapMs: 450, // two enemies never start a windup closer together than this
  windupSpeedup: 0.3, // by the end of the run windups are this much shorter
  minWindupMs: 320,

  // Crowd AI. Enemies without a token keep to a flank spot near the player.
  ai: {
    flankDistance: { min: 280, max: 427 }, // sideways gap kept while waiting
    flankLaneOffset: { min: 73, max: 147 }, // depth gap kept while waiting
    flankSpeedScale: 0.7, // waiting enemies stroll rather than run
    flankRepositionMs: { min: 1100, max: 2200 }, // how often they pick a new spot
    flankSwitchSideChance: 0.25,
    attackWaitMs: { min: 500, max: 1800 }, // pause before asking for a token
    strikeDistance: 160, // where a token holder wants to stand
    strikeRange: 200, // it winds up once it is this close...
    strikeLaneAlign: 19, // ...and this well lined up in depth
    hurryDistance: 507, // enemies further than this from where they want to be run...
    hurrySpeedScale: 2.2, // ...this much faster, so nobody is left behind
  },

  // Waves. A new wave arrives when you walk spawnAdvancePx past the last one,
  // OR spawnIntervalMs after it, so holding D or standing still both lose.
  waveSize: { min: 2, max: 3 },
  maxAliveEnemies: 5, // never more than this many enemies at once
  spawnAdvancePx: 560, // walk this far right past the last spawn to trigger the next
  spawnIntervalMs: 6500, // ...or wait this long since the last spawn
  spawnEmptyDelayMs: 1500, // with nobody alive, the next wave comes after this pause
  offscreenMarginPx: 293, // an enemy this far behind the camera is moved back ahead
  spawnAheadPx: 93, // enemies appear this far beyond the right screen edge
  spawnSpacingPx: 107,
  enemyLeftPadPx: 40, // enemies stay at least this far inside the left screen edge
  enemyRightRunPx: 533, // ...and may wander this far beyond the right screen edge

  // Ingredient pickups
  pickupBlinkMs: 3500,
  pickupDespawnMs: 5000,
  pickupRadiusX: 56,
  pickupRadiusY: 35,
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
    risePx: 77,
    popMs: 150,
    fadeMs: 320,
    fontSize: 35,
    headY: -150, // above the fighter's feet, in the fighter's own units (it is scaled with the fighter)
    stackGapPx: 37, // a second label at the same spot sits this much higher
    stackRadiusPx: 187, // labels closer than this sideways count as the same spot
  },
  sound: { master: 0.5, music: 0.32, musicPausedScale: 0.45 },
};

export const ART = {
  menu: { veilColour: 0x392b35, veilAlpha: 0.14 },
  parallax: { sky_mountains: 0, mid_hills_trees: 0.12, river_bank: 0.42, road_floor: 1 },
  // Visible vertical bands inside the 1280x720 valley layers so transparent sky/ground isn't overdrawn 4x.
  layerBands: {
    sky_mountains: { top: 0, height: 340 },
    mid_hills_trees: { top: 192, height: 200 },
    river_bank: { top: 320, height: 148 },
    road_floor: { top: 430, height: 290 },
  },
  clouds: { poolSize: 5, driftPxPerSecond: 8, parallax: 0.08, yMin: 48, yStep: 37, width: 160, height: 67, bobPeriodMs: 1300, bobAmplitudePx: 5 },
  birds: { poolSize: 3, driftPxPerSecond: 49, parallax: 0.04, flapPeriodMs: 280, yMin: 83, yStep: 36, frameWidth: 43, frameHeight: 32, bobPeriodMs: 370, bobAmplitudePx: 5 },
  shimmer: { poolSize: 18, spawnEveryMs: 150, lifetimeMs: 1150, lifetimeMinScale: 0.75, lifetimeVariance: 0.5, speedPxPerSecond: 29, speedMinScale: 0.6, speedVariance: 0.8, rotationJitter: 0.06, maxAlpha: 0.68, yMin: 365, yMax: 421 },
  stall: {
    width: 373,
    height: 293,
    baseY: 339, // roadside verge along the top curb of the walkable floor
    homeY: 393, // hero landmark position on the Home screen
    homeX: 1080,
    firstX: 227,
    everyPx: 2400,
    mouthX: 0, // centre of the open clay tandoor mouth inside tandoor_stall.svg
    mouthY: 51,
    particleSpreadPx: 9,
    flagCount: 7,
    flagSwayDeg: 7,
    flagPeriodMs: 1500,
    flagBobPx: 1.7,
    lanternOffsetX: 144,
    lanternOffsetY: -16,
    lanternPulseMs: 1200,
    lanternBaseAlpha: 0.55,
    lanternAlphaPulse: 0.22,
  },
  embers: {
    poolSize: 22,
    spawnEveryMs: 170,
    lifetimeMs: 1350,
    lifetimeVariance: 0.28,
    speedY: -56,
    speedVariance: 0.28,
    driftX: 32,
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
    speedY: -29,
    speedVariance: 0.28,
    driftX: 11,
    spinSpeed: 0.8,
    minScale: 0.7,
    maxScale: 1.3,
    scaleGrowth: 0.8,
    alpha: 0.45,
  },
};
