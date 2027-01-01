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

// The brawler is laid out in 1280x720 logical design units (4/3 of the original
// 960x540 layout), while the WebGL canvas renders at RENDER_SCALE (1.5x = 1920x1080)
// with camera origin (0,0) zoom so text, SVGs, and vector edges stay razor-sharp
// at native 1080p with minimal fill-rate overhead thanks to cropped parallax bands.
export const CANVAS = { width: 1280, height: 720 };
export const RENDER_SCALE = 1.5; // 1920x1080 native HD backing canvas
export const WORLD_SCALE = 4 / 3; // characters and props are drawn this much bigger than their 960x540 design

// Text textures are rasterized at 2x-3x logical pixels so glyphs stay supersampled
// and crisp even on 100%-scaled 1080p screens (dpr = 1) as well as HiDPI monitors.
export const TEXT_RESOLUTION = Math.max(
  2,
  Math.min(Math.ceil((typeof window === 'undefined' ? 1.5 : window.devicePixelRatio || 1) * RENDER_SCALE), 3),
);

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
  dust: { poolSize: 18, lifeMs: 360, risePx: 14, driftPx: 18, startScale: 0.7, endScale: 1.5, alpha: 0.42 },
  parrySpark: { poolSize: 6, lifeMs: 260, startScale: 0.5, endScale: 1.85 },
  walk: { strideRadPerPx: 0.056, minSpeedPx: 12, blendInRate: 14, blendOutRate: 10 },
};

// Skill-based leaderboard scoring. Parrying is the centerpiece of high-skill play:
// fast parries, unbroken streaks, and stun finishers pay dramatically more than plain slashes.
export const SCORING = {
  parryBase: 250,
  parrySpeedCutoffMs: 750, // reactions faster than this earn a reflex bonus
  parrySpeedBonusPerMs: 0.6,
  parrySpeedBonusCap: 350,
  streakStep: 0.25, // +0.25x per consecutive parry after the first
  maxMultiplier: 3, // reaches 3.0x at a 9-parry streak
  stunFinisherBonus: 150, // finishing a parried/stunned enemy
  specialMultiKillBonus: 200, // per extra enemy caught in one Katana Slash special
  pickupScale: 0.75, // skewering a drop awards this fraction of the enemy's base points × multiplier
  survivalBonus: 500, // finishing the full 2:00 round
  heartBonus: 150, // per remaining heart at round end
  untouchableBonus: 1200, // surviving the full round with 0 hits taken
  avgReflexCutoffMs: 700, // end-of-run average reaction speed bonus cutoff
  avgReflexPerMs: 2.5,
  avgReflexCap: 1200,
  maxStreakBonusPer: 180,
  gradeThresholds: {
    'S+': 25000,
    S: 17000,
    A: 11000,
    B: 6000,
    C: 2500,
  },
  untouchableSPlusFloor: 20000,
};

export const ART = {
  menu: { veilColour: 0x060a14, veilAlpha: 0.42 },
  parallax: { sky_mountains: 0, mid_hills_trees: 0.12, river_bank: 0.42, road_floor: 1 },
  // Visible vertical bands inside the 1280x720 midnight jungle layers so transparent sky/ground isn't overdrawn 4x.
  layerBands: {
    sky_mountains: { top: 0, height: 360 },
    mid_hills_trees: { top: 170, height: 240 },
    river_bank: { top: 310, height: 158 },
    road_floor: { top: 430, height: 290 },
  },
  clouds: { poolSize: 5, driftPxPerSecond: 7, parallax: 0.08, yMin: 52, yStep: 36, width: 184, height: 74, bobPeriodMs: 1500, bobAmplitudePx: 4 },
  birds: { poolSize: 4, driftPxPerSecond: 58, parallax: 0.05, flapPeriodMs: 240, yMin: 74, yStep: 34, frameWidth: 44, frameHeight: 32, bobPeriodMs: 320, bobAmplitudePx: 6 },
  shimmer: { poolSize: 20, spawnEveryMs: 140, lifetimeMs: 1350, lifetimeMinScale: 0.75, lifetimeVariance: 0.5, speedPxPerSecond: 24, speedMinScale: 0.6, speedVariance: 0.8, rotationJitter: 0.08, maxAlpha: 0.55, yMin: 366, yMax: 422 },
  fireflies: { poolSize: 18, yMin: 265, yMax: 445, driftSpeed: 18, pulsePeriodMs: 1400 },
  stall: {
    width: 440,
    height: 293,
    baseY: 346, // parked along the moonlit jungle roadside clearing
    homeY: 406, // hero landmark position on the Home screen
    homeX: 1030,
    firstX: 250,
    everyPx: 2400,
    mouthX: -148, // stone-ring campfire beside the camper van awning
    mouthY: 94,
    particleSpreadPx: 14,
    flagCount: 7, // warm camp string bulbs hanging along the van's side awning
    flagSwayDeg: 5,
    flagPeriodMs: 1700,
    flagBobPx: 1.4,
    lanternOffsetX: 158, // camper van headlights + campfire warm glow
    lanternOffsetY: 56,
    lanternPulseMs: 1100,
    lanternBaseAlpha: 0.62,
    lanternAlphaPulse: 0.2,
  },
  embers: {
    poolSize: 26,
    spawnEveryMs: 135,
    lifetimeMs: 1450,
    lifetimeVariance: 0.3,
    speedY: -62,
    speedVariance: 0.3,
    driftX: 34,
    spinSpeed: 0.9,
    minScale: 0.6,
    maxScale: 1.25,
    alpha: 0.95,
  },
  smoke: {
    poolSize: 10,
    spawnEveryMs: 400,
    lifetimeMs: 2800,
    lifetimeVariance: 0.28,
    speedY: -31,
    speedVariance: 0.28,
    driftX: 14,
    spinSpeed: 0.8,
    minScale: 0.7,
    maxScale: 1.35,
    scaleGrowth: 0.9,
    alpha: 0.36,
  },
};
