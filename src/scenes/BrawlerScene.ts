import Phaser from 'phaser';
import { BOOTH, BRAWLER, FEEL, RENDER_SCALE } from '../config';
import { AttackTokenManager } from '../combat/AttackTokenManager';
import { EnemyBrain, type BrainPhase, type BrainWorld } from '../combat/EnemyBrain';
import { HitStop, parryLabel, pickupLabel } from '../combat/feel';
import { computeAvgReactionMs, formatTimer, healForPickup, inBrawlerReach, waveDifficulty } from '../combat/rules';
import {
  computeKillPoints,
  computeParryPoints,
  computePickupPoints,
  computeScoreBreakdown,
  computeSpecialMultiBonus,
  formatPoints,
  streakMultiplier,
  type ScoreBreakdown,
} from '../combat/scoring';
import { isBehindCamera, recycleX, shouldSpawnWave, spawnCount, type SpawnRules } from '../combat/waves';
import { spawnPool, type IngredientDef } from '../data/roster';
import { getWarrior, type WarriorDef } from '../data/warriors';
import { BrawlerFighter, type BrawlerState } from '../entities/BrawlerFighter';
import { FloatingTextPool } from '../entities/FloatingText';
import { IngredientPickup } from '../entities/IngredientPickup';
import type { SoundFX } from '../audio/SoundFX';
import { CREAM, CYAN, FONT, GOLD, MUTED, ORANGE, SIZE, drawPanel, getSfx, logicalViewport } from './ui';
import { IdleTimer } from '../services/idle';
import { Valley } from '../art/Valley';
import { viewportOffset } from '../art/valleyLayout';
import {
  DUST_TEXTURE,
  PARRY_SPARK_TEXTURE,
  UI_ARROW,
  UI_HEART,
  UI_HEART_EMPTY,
  UI_PIP,
  UI_PIP_EMPTY,
  bodyArt,
  fitIcon,
  iconTexture,
  uiTexture,
  warriorBodyArt,
  warriorIconTexture,
} from '../art/textures';

interface Enemy {
  def: IngredientDef;
  fighter: BrawlerFighter;
  brain: EnemyBrain;
  alive: boolean;
}

// What a finished run hands to the results screen.
export interface RunResult {
  warriorId: string;
  skewerScore: number; // total ingredients collected on the skewer
  kills: number;
  parries: number;
  hitsTaken: number;
  remainingHealth: number;
  avgReactionMs: number | null; // null when nothing was parried
  maxParryStreak: number;
  survived: boolean; // false if health ran out before the clock did
  breakdown: ScoreBreakdown;
}

type KeyName =
  | 'up' | 'down' | 'left' | 'right'
  | 'arrowUp' | 'arrowDown' | 'arrowLeft' | 'arrowRight'
  | 'strike' | 'strikeAlt' | 'parry' | 'pause' | 'mute';

const PHASE_TO_STATE: Record<BrainPhase, BrawlerState> = {
  flank: 'ready',
  approach: 'ready',
  windup: 'windup',
  lunge: 'lunge',
  recover: 'recover',
  stunned: 'stunned',
  hurt: 'hurt',
};

const FLOAT_DEPTH = 4500;
const HUD_DEPTH = 5000;
const REACTION_CLAMP_MS = 250;
const OVERLAY_DEPTH = 6000;

// HUD layout, in canvas pixels (1280x720).
const HUD_MARGIN = 22;
const HEART_STEP = 38;
const PIP_STEP = 30;

type HudObject =
  | Phaser.GameObjects.Text
  | Phaser.GameObjects.Image
  | Phaser.GameObjects.Graphics
  | Phaser.GameObjects.Container
  | Phaser.GameObjects.Rectangle;

interface DustPuff {
  sprite: Phaser.GameObjects.Image;
  ageMs: number;
  lifeMs: number;
  vx: number;
  vy: number;
}

interface ParrySpark {
  sprite: Phaser.GameObjects.Image;
  ageMs: number;
  lifeMs: number;
}

export class BrawlerScene extends Phaser.Scene {
  player!: BrawlerFighter;
  enemies: Enemy[] = [];
  pickups: IngredientPickup[] = [];

  started = false;
  paused = false;
  over = false;
  elapsedMs = 0; // game time: stops while paused

  // Run stats
  skewerScore = 0;
  combatPoints = 0;
  parryPoints = 0;
  killPoints = 0;
  skewerPoints = 0;
  specialPoints = 0;
  kills = 0;
  parries = 0;
  hitsTaken = 0;
  streak = 0; // parries in a row without getting hit
  maxStreak = 0;
  charge = 0; // parries banked toward the katana special
  reactionTimesMs: number[] = [];

  private warriorDef: WarriorDef = getWarrior('male');
  private tokens!: AttackTokenManager;
  private nextEnemyId = 0;
  private lastSpawnX = 0;
  private lastSpawnAtMs = 0;
  private parryPressedAtMs = 0;
  private frameStartedAt = 0;
  private canRestartAt = 0;
  private leaving = false;
  private pauseIdle = new IdleTimer(BOOTH.idleResetMs);
  private valley!: Valley;
  private hitStop = new HitStop();
  private floaters!: FloatingTextPool;
  private dustPool: DustPuff[] = [];
  private sparkPool: ParrySpark[] = [];
  private sfx!: SoundFX;
  private keys!: Record<KeyName, Phaser.Input.Keyboard.Key>;

  private hearts: Phaser.GameObjects.Image[] = [];
  private pips: Phaser.GameObjects.Image[] = [];
  private lastHudHealth = -1;
  private lastHudTimer = '';
  private lastHudPoints = -1;
  private lastHudSkewer = -1;
  private lastHudStreak = -1;
  private lastHudPips = -1;
  private lastHudSpecial: boolean | null = null;
  private specialText!: Phaser.GameObjects.Text;
  private multiplierText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private pointsText!: Phaser.GameObjects.Text;
  private skewerText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private muteIcon: Phaser.GameObjects.Image | null = null;
  private specialBadge: Phaser.GameObjects.Image | null = null;
  private goArrow!: Phaser.GameObjects.Container;
  private message!: Phaser.GameObjects.Text;
  private hudRoot!: Phaser.GameObjects.Container;
  private overlayRoot!: Phaser.GameObjects.Container;
  private overlayShade!: Phaser.GameObjects.Rectangle;
  private overlayPanel!: Phaser.GameObjects.Graphics;
  private overlayTitle!: Phaser.GameObjects.Text;
  private overlayBody!: Phaser.GameObjects.Text;

  constructor() {
    super('brawler');
  }

  init(data: { warriorId?: string }) {
    this.warriorDef = getWarrior(data?.warriorId);
    this.enemies = [];
    this.pickups = [];
    this.started = false;
    this.paused = false;
    this.over = false;
    this.elapsedMs = 0;
    this.skewerScore = 0;
    this.combatPoints = 0;
    this.parryPoints = 0;
    this.killPoints = 0;
    this.skewerPoints = 0;
    this.specialPoints = 0;
    this.kills = 0;
    this.parries = 0;
    this.hitsTaken = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.charge = 0;
    this.reactionTimesMs = [];
    this.nextEnemyId = 0;
    this.lastSpawnX = 0;
    this.lastSpawnAtMs = 0;
    this.leaving = false;
    this.pauseIdle = new IdleTimer(BOOTH.idleResetMs);
    this.hitStop = new HitStop();
    this.dustPool = [];
    this.sparkPool = [];
    this.lastHudHealth = -1;
    this.lastHudTimer = '';
    this.lastHudPoints = -1;
    this.lastHudSkewer = -1;
    this.lastHudStreak = -1;
    this.lastHudPips = -1;
    this.lastHudSpecial = null;
  }

  create() {
    this.valley = new Valley(this);
    this.floaters = new FloatingTextPool(this, FLOAT_DEPTH);
    this.buildFxPools();
    this.sfx = getSfx(this);

    const { extraX, extraY } = this.viewOffset();
    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE).setScroll(-extraX, -extraY);

    this.tokens = new AttackTokenManager(BRAWLER.maxAttackers, BRAWLER.attackGapMs);
    const startY = (BRAWLER.floorMinY + BRAWLER.floorMaxY) / 2;
    this.player = new BrawlerFighter(this, BRAWLER.playerStartX, startY, this.warriorDef.look, {
      health: BRAWLER.playerHealth,
      carriesSkewer: true,
      isWarrior: true,
      ingredientId: this.warriorDef.id,
      bodyArt: warriorBodyArt(this, this.warriorDef.id),
      onStep: (x, y, facing) => this.spawnDust(x - facing * 10, y - 2, -facing, 1),
    });

    this.buildHud();
    this.applyViewportLayout();
    const onResize = () => this.applyViewportLayout();
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      this.sfx.setMusicDucked(false);
    });

    this.bindInput();
    this.lastSpawnX = this.player.x;
    this.spawnWave();
    this.updateHud();
    this.showOverlay(
      `${this.warriorDef.name} · NIGHT HUNT`,
      'Parry crimson flashes to boost your skill multiplier\nClick or press any key to begin',
    );
  }

  update(_time: number, delta: number) {
    if (this.paused && !this.over && !this.leaving && this.pauseIdle.tick(delta)) {
      this.leaving = true;
      this.scene.start('home');
      return;
    }
    if (!this.started || this.paused || this.over) {
      const idleFrame = Math.min(delta, 50);
      this.valley.update(this.cameras.main.scrollX, idleFrame);
      this.floaters.update(idleFrame);
      this.updateFxPools(idleFrame);
      return;
    }

    const frame = Math.min(delta, 50);
    this.floaters.update(frame);
    this.updateFxPools(frame);

    const dt = this.hitStop.advance(frame);
    if (dt <= 0) return;
    this.elapsedMs += dt;
    this.frameStartedAt = performance.now();

    this.movePlayer(dt);
    if (this.player.tick(dt)) this.nextPlayerState();
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateWaves();
    this.updateCamera(dt);
    this.valley.update(this.cameras.main.scrollX, dt);
    this.updateHud();

    if (!this.over && this.elapsedMs >= BRAWLER.roundDurationMs) this.finishRun(true);
  }

  // ---------------------------------------------------------------- input

  private bindInput() {
    const keyboard = this.input.keyboard!;
    this.keys = keyboard.addKeys({
      up: 'W',
      down: 'S',
      left: 'A',
      right: 'D',
      arrowUp: 'UP',
      arrowDown: 'DOWN',
      arrowLeft: 'LEFT',
      arrowRight: 'RIGHT',
      strike: 'J',
      strikeAlt: 'SPACE',
      parry: 'K',
      pause: 'ESC',
      mute: 'M',
    }) as typeof this.keys;

    this.keys.strike.on('down', () => this.onButton('strike'));
    this.keys.strikeAlt.on('down', () => this.onButton('strike'));
    this.keys.parry.on('down', () => this.onButton('parry'));
    this.keys.pause.on('down', () => this.togglePause());
    this.keys.mute.on('down', () => {
      this.sfx.unlock();
      this.sfx.toggleMute();
      this.updateMuteText();
    });
    keyboard.on('keydown', (event: KeyboardEvent) => {
      this.pauseIdle.touch();
      this.sfx.unlock();
      if (!this.started && event.key !== 'Escape' && event.key.toLowerCase() !== 'm') this.beginRun();
    });

    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', () => this.pauseIdle.touch());
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.pauseIdle.touch();
      this.sfx.unlock();
      this.onButton(pointer.rightButtonDown() ? 'parry' : 'strike');
    });
  }

  private onButton(action: 'strike' | 'parry') {
    if (!this.started) {
      this.beginRun();
      return;
    }
    if (this.over) {
      if (this.time.now >= this.canRestartAt) this.goToResults();
      return;
    }
    if (this.paused) return;

    if (action === 'strike') this.strike();
    else this.parry();
  }

  private beginRun() {
    this.started = true;
    this.hideOverlay();
  }

  private togglePause() {
    if (!this.started || this.over) return;
    this.paused = !this.paused;
    this.pauseIdle.touch();
    this.sfx.setMusicDucked(this.paused);
    if (this.paused) this.showOverlay('PAUSED', 'Press Esc to resume\nLeaving pause idle ends the run');
    else this.hideOverlay();
  }

  // --------------------------------------------------------------- player

  private movePlayer(dt: number) {
    const player = this.player;
    const keys = this.keys;
    const camera = this.cameras.main;
    const seconds = dt / 1000;

    if (player.state === 'lunge') {
      player.x += player.facing * BRAWLER.specialLungeSpeed * seconds;
    } else if (player.state === 'ready' || player.state === 'parry' || player.state === 'cooldown') {
      const dirX =
        Number(keys.right.isDown || keys.arrowRight.isDown) - Number(keys.left.isDown || keys.arrowLeft.isDown);
      const dirY = Number(keys.down.isDown || keys.arrowDown.isDown) - Number(keys.up.isDown || keys.arrowUp.isDown);
      const diagonal = dirX !== 0 && dirY !== 0 ? Math.SQRT1_2 : 1;

      player.x += dirX * BRAWLER.walkSpeedX * diagonal * seconds;
      player.y += dirY * BRAWLER.walkSpeedY * diagonal * seconds;
      if (dirX !== 0) player.facing = dirX > 0 ? 1 : -1;
    }

    const { width: viewW } = logicalViewport(this);
    const minX = camera.scrollX + BRAWLER.leftMargin;
    const maxX = camera.scrollX + viewW - BRAWLER.rightMargin;
    player.x = Phaser.Math.Clamp(player.x, minX, maxX);
    player.y = Phaser.Math.Clamp(player.y, BRAWLER.floorMinY, BRAWLER.floorMaxY);
  }

  private strike() {
    const player = this.player;
    if (player.state !== 'ready') return;

    if (player.specialCharged) {
      this.faceTarget(BRAWLER.specialReach, BRAWLER.specialLaneTolerance);
      this.charge = 0;
      player.specialCharged = false;
      player.setState('lunge', BRAWLER.specialLungeMs);
      this.spawnDust(player.x - player.facing * 18, player.y - 4, -player.facing, 1.5);
      this.sfx.special();
      this.shake(FEEL.shake.special);
      this.resolveSpecial();
    } else {
      this.faceTarget(BRAWLER.reach, BRAWLER.laneTolerance);
      player.setState('windup', BRAWLER.strikeWindupMs);
      this.sfx.strike();
    }
  }

  private parry() {
    if (this.player.state !== 'ready') return;
    this.player.setState('parry', BRAWLER.parryWindowMs);
    this.parryPressedAtMs = this.preciseNowMs();
  }

  private faceTarget(reach: number, laneTolerance: number) {
    const player = this.player;
    const behind = { x: player.x, y: player.y, facing: (player.facing === 1 ? -1 : 1) as 1 | -1 };
    const hittable = (from: typeof behind) =>
      this.enemies.some((enemy) => enemy.alive && inBrawlerReach(from, enemy.fighter, reach, laneTolerance));

    if (!hittable(player) && hittable(behind)) player.facing = behind.facing;
  }

  private nextPlayerState() {
    const player = this.player;
    switch (player.state) {
      case 'windup':
        player.setState('recover', BRAWLER.strikeRecoverMs);
        this.resolveStrike();
        break;
      case 'lunge':
        player.setState('recover', BRAWLER.strikeRecoverMs);
        break;
      case 'parry':
        player.setState('cooldown', BRAWLER.parryCooldownMs);
        break;
      default:
        player.setState('ready');
    }
  }

  private resolveStrike() {
    const player = this.player;
    let nearest: Enemy | null = null;
    for (const enemy of this.enemies) {
      if (!enemy.alive || !inBrawlerReach(player, enemy.fighter, BRAWLER.reach, BRAWLER.laneTolerance)) continue;
      if (!nearest || Math.abs(enemy.fighter.x - player.x) < Math.abs(nearest.fighter.x - player.x)) nearest = enemy;
    }
    if (!nearest) return;

    const stunned = nearest.brain.phase === 'stunned';
    this.damageEnemy(nearest, stunned ? BRAWLER.stunnedDamage : BRAWLER.strikeDamage, stunned);
  }

  private resolveSpecial() {
    const player = this.player;
    let hits = 0;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (!inBrawlerReach(player, enemy.fighter, BRAWLER.specialReach, BRAWLER.specialLaneTolerance)) continue;
      this.damageEnemy(enemy, BRAWLER.specialDamage, enemy.brain.phase === 'stunned');
      hits += 1;
    }
    const multiBonus = computeSpecialMultiBonus(hits, this.streak);
    if (multiBonus > 0) {
      this.specialPoints += multiBonus;
      this.combatPoints += multiBonus;
    }
    this.say(
      hits > 1
        ? `KATANA SLASH ×${hits}! +${formatPoints(multiBonus)}`
        : 'KATANA SLASH!',
    );
  }

  private damagePlayer() {
    const player = this.player;
    player.health -= 1;
    this.hitsTaken += 1;
    player.invulnerableMs = BRAWLER.hurtInvulnMs;
    player.flashHit();
    player.setState('hurt', BRAWLER.hurtMs);

    this.streak = 0;
    this.charge = 0;
    player.specialCharged = false;
    this.say('STREAK BROKEN!');
    this.sfx.hurt();
    this.hitStop.trigger(FEEL.hitStopMs.hurt);
    this.shake(FEEL.shake.hurt);

    if (player.health <= 0) this.finishRun(false);
  }

  // -------------------------------------------------------------- enemies

  private updateEnemies(dt: number) {
    const camera = this.cameras.main;
    const { width: viewW } = logicalViewport(this);
    const world: BrainWorld = {
      nowMs: this.elapsedMs,
      difficulty: waveDifficulty(this.elapsedMs, BRAWLER.roundDurationMs),
      target: this.player,
      bounds: {
        minX: camera.scrollX + BRAWLER.enemyLeftPadPx,
        maxX: camera.scrollX + viewW + BRAWLER.enemyRightRunPx,
        minY: BRAWLER.floorMinY,
        maxY: BRAWLER.floorMaxY,
      },
    };

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const event = enemy.brain.update(dt, world);
      if (enemy.brain.phase === 'lunge' || event === 'strike') this.resolveLunge(enemy, event === 'strike');
      if (this.over) return;
    }

    this.separateEnemies();

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const { brain, fighter } = enemy;
      fighter.show(PHASE_TO_STATE[brain.phase], brain.timeLeft, brain.duration);
      fighter.animate(dt);
    }
  }

  private resolveLunge(enemy: Enemy, thrustEnded: boolean) {
    const { brain, fighter, def } = enemy;
    const player = this.player;

    const stillToTravel = thrustEnded ? 0 : (def.stats.lungeSpeed * Math.max(brain.timeLeft, 0)) / 1000;
    const onCourse = inBrawlerReach(fighter, player, BRAWLER.enemyReach + stillToTravel, BRAWLER.laneTolerance);
    if (onCourse && player.state === 'parry') {
      this.onParry(enemy);
      return;
    }

    if (thrustEnded && onCourse && player.invulnerableMs <= 0) this.damagePlayer();
  }

  private onParry(enemy: Enemy) {
    const player = this.player;

    const reactionMs = Math.max(0, this.parryPressedAtMs - enemy.brain.windupStartMs);
    this.reactionTimesMs.push(reactionMs);

    this.parries += 1;
    this.streak += 1;
    this.maxStreak = Math.max(this.maxStreak, this.streak);
    const pts = computeParryPoints(reactionMs, this.streak);
    this.parryPoints += pts;
    this.combatPoints += pts;

    enemy.brain.stun(BRAWLER.enemyStunMs);
    player.setState('ready');
    this.spawnParrySpark((player.x + enemy.fighter.x) / 2, player.y - 68);

    const wasCharged = player.specialCharged;
    this.charge = Math.min(this.charge + 1, BRAWLER.parriesForSpecial);
    player.specialCharged = this.charge >= BRAWLER.parriesForSpecial;

    this.hitStop.trigger(FEEL.hitStopMs.parry);
    this.shake(FEEL.shake.parry);
    this.sfx.parry();
    this.floaters.show(player.x, player.headY, parryLabel(reactionMs, pts), CYAN);
    if (player.specialCharged && !wasCharged) {
      this.sfx.specialReady();
      this.floaters.show(player.x, player.headY, 'KATANA SLASH READY!', GOLD);
    }
  }

  private damageEnemy(enemy: Enemy, amount: number, wasStunned: boolean) {
    const { fighter, brain } = enemy;
    fighter.health -= amount;
    fighter.flashHit();
    this.sfx.hit();

    if (fighter.health <= 0) {
      this.killEnemy(enemy, wasStunned);
    } else {
      this.hitStop.trigger(FEEL.hitStopMs.hit);
      if (brain.hurt(BRAWLER.enemyHurtMs)) fighter.x += this.player.facing * BRAWLER.hitKnockback;
    }
  }

  private killEnemy(enemy: Enemy, wasStunned: boolean) {
    enemy.alive = false;
    enemy.brain.dispose();
    this.kills += 1;
    const pts = computeKillPoints(enemy.def.points, this.streak, wasStunned);
    this.killPoints += pts;
    this.combatPoints += pts;
    this.floaters.show(
      enemy.fighter.x,
      enemy.fighter.headY,
      wasStunned ? `FINISHER +${pts}` : `+${pts}`,
      wasStunned ? GOLD : '#fca5a5',
    );
    this.pickups.push(new IngredientPickup(this, enemy.fighter.x, enemy.fighter.y, enemy.def, iconTexture(this, enemy.def.id)));
    enemy.fighter.playDeath(BRAWLER.enemyDeathMs);
    this.hitStop.trigger(FEEL.hitStopMs.kill);
    this.shake(FEEL.shake.kill);
  }

  private separateEnemies() {
    const canShuffle = (enemy: Enemy) => enemy.alive && (enemy.brain.phase === 'flank' || enemy.brain.phase === 'approach');
    const gap = BRAWLER.enemySeparation;

    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i];
        const b = this.enemies[j];
        if (!a.alive || !b.alive) continue;

        const dx = b.fighter.x - a.fighter.x;
        const dy = b.fighter.y - a.fighter.y;
        if (Math.abs(dx) >= gap || Math.abs(dy) >= gap / 2) continue;

        const push = ((gap - Math.abs(dx)) / 2) * 0.2;
        const direction = dx >= 0 ? 1 : -1;
        if (canShuffle(a)) a.fighter.x -= direction * push;
        if (canShuffle(b)) b.fighter.x += direction * push;
      }
    }
  }

  // ---------------------------------------------------------------- waves

  private updateWaves() {
    this.enemies = this.enemies.filter((enemy) => enemy.alive);
    this.recycleStragglers();

    this.goArrow.setVisible(this.enemies.length === 0);

    const rules: SpawnRules = {
      advancePx: BRAWLER.spawnAdvancePx,
      intervalMs: BRAWLER.spawnIntervalMs,
      emptyDelayMs: BRAWLER.spawnEmptyDelayMs,
      maxAlive: BRAWLER.maxAliveEnemies,
    };
    const state = {
      playerX: this.player.x,
      lastSpawnX: this.lastSpawnX,
      nowMs: this.elapsedMs,
      lastSpawnAtMs: this.lastSpawnAtMs,
      aliveCount: this.enemies.length,
    };
    if (shouldSpawnWave(state, rules)) this.spawnWave();
  }

  private recycleStragglers() {
    const camera = this.cameras.main;
    const { width: viewW } = logicalViewport(this);
    for (const enemy of this.enemies) {
      if (!isBehindCamera(enemy.fighter.x, camera.scrollX, BRAWLER.offscreenMarginPx)) continue;
      enemy.fighter.x = recycleX(camera.scrollX, viewW, BRAWLER.spawnAheadPx);
      enemy.fighter.y = Phaser.Math.Between(BRAWLER.floorMinY, BRAWLER.floorMaxY);
      enemy.brain.reset();
    }
  }

  private spawnWave() {
    this.lastSpawnX = this.player.x;
    this.lastSpawnAtMs = this.elapsedMs;

    const difficulty = waveDifficulty(this.elapsedMs, BRAWLER.roundDurationMs);
    const pool = spawnPool(difficulty);
    const wanted = Phaser.Math.Between(BRAWLER.waveSize.min, BRAWLER.waveSize.max);
    const count = spawnCount(wanted, this.enemies.length, BRAWLER.maxAliveEnemies);
    const { width: viewW } = logicalViewport(this);
    const edgeX = this.cameras.main.scrollX + viewW + BRAWLER.spawnAheadPx;

    for (let i = 0; i < count; i++) {
      const def = Phaser.Utils.Array.GetRandom(pool);
      const x = edgeX + i * BRAWLER.spawnSpacingPx;
      const y = Phaser.Math.Between(BRAWLER.floorMinY, BRAWLER.floorMaxY);
      const fighter = new BrawlerFighter(this, x, y, def.look, {
        health: def.stats.hp,
        facing: -1,
        telegraphs: true,
        showHealthBar: true,
        ingredientId: def.id,
        bodyArt: bodyArt(this, def.id),
        onStep: (sx, sy, sf) => this.spawnDust(sx - sf * 6, sy - 1, -sf, 0.65),
      });
      const brain = new EnemyBrain(this.nextEnemyId++, fighter, def.stats, this.tokens);
      this.enemies.push({ def, fighter, brain, alive: true });
    }
  }

  // -------------------------------------------------------------- pickups

  private updatePickups(dt: number) {
    const player = this.player;
    this.pickups = this.pickups.filter((pickup) => {
      if (!pickup.update(dt)) return false;
      if (!pickup.isTouching(player)) return true;

      this.collect(pickup);
      return false;
    });
  }

  private collect(pickup: IngredientPickup) {
    const player = this.player;
    this.skewerScore += 1;
    const pts = computePickupPoints(pickup.ingredient.points, this.streak);
    this.skewerPoints += pts;
    this.combatPoints += pts;
    player.addToSkewer(iconTexture(this, pickup.ingredient.id));
    this.sfx.pickup();
    this.floaters.show(player.x, player.headY, pickupLabel(pickup.ingredient.name, pts), GOLD);

    const heal = healForPickup(this.skewerScore, BRAWLER.healEveryPickups, BRAWLER.healAmount);
    player.health = Math.min(player.maxHealth, player.health + heal);
    pickup.destroy();
  }

  // --------------------------------------------------- camera & background

  private updateCamera(dt: number) {
    const camera = this.cameras.main;
    const { extraX } = this.viewOffset();
    const goal = Math.max(camera.scrollX, this.player.x - (BRAWLER.cameraAnchorX + extraX));
    const ease = 1 - Math.exp((-BRAWLER.cameraFollowRate * dt) / 1000);
    camera.scrollX += (goal - camera.scrollX) * ease;
  }

  private viewOffset() {
    const { width, height } = logicalViewport(this);
    return viewportOffset(width, height, BRAWLER.viewWidth, BRAWLER.viewHeight);
  }

  private applyViewportLayout() {
    const { width, height } = logicalViewport(this);
    const { extraX, extraY } = this.viewOffset();
    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
    this.cameras.main.scrollY = -extraY;
    this.hudRoot?.setPosition(extraX, extraY);
    this.overlayRoot?.setPosition(extraX, extraY);
    this.overlayShade?.setSize(width, height);
  }

  // ------------------------------------------------------------------ FX pools

  private buildFxPools() {
    for (let i = 0; i < FEEL.dust.poolSize; i++) {
      const sprite = this.add.image(0, 0, DUST_TEXTURE).setVisible(false);
      this.dustPool.push({ sprite, ageMs: FEEL.dust.lifeMs, lifeMs: FEEL.dust.lifeMs, vx: 0, vy: 0 });
    }
    for (let i = 0; i < FEEL.parrySpark.poolSize; i++) {
      const sprite = this.add.image(0, 0, PARRY_SPARK_TEXTURE).setDepth(FLOAT_DEPTH - 50).setVisible(false);
      this.sparkPool.push({ sprite, ageMs: FEEL.parrySpark.lifeMs, lifeMs: FEEL.parrySpark.lifeMs });
    }
  }

  private spawnDust(x: number, y: number, dirX: number, strength = 1) {
    const slot = this.dustPool.find((p) => p.ageMs >= p.lifeMs);
    if (!slot) return;
    slot.ageMs = 0;
    slot.lifeMs = FEEL.dust.lifeMs * (0.85 + Math.random() * 0.3);
    slot.vx = dirX * FEEL.dust.driftPx * (0.7 + Math.random() * 0.6);
    slot.vy = -FEEL.dust.risePx * (0.7 + Math.random() * 0.5);
    slot.sprite
      .setPosition(x + (Math.random() - 0.5) * 8, y)
      .setDepth(y - 1)
      .setScale(FEEL.dust.startScale * strength)
      .setAlpha(FEEL.dust.alpha * strength)
      .setVisible(true);
  }

  private spawnParrySpark(x: number, y: number) {
    const slot = this.sparkPool.find((p) => p.ageMs >= p.lifeMs);
    if (!slot) return;
    slot.ageMs = 0;
    slot.lifeMs = FEEL.parrySpark.lifeMs;
    slot.sprite
      .setPosition(x, y)
      .setScale(FEEL.parrySpark.startScale)
      .setAlpha(1)
      .setAngle(Math.random() * 45)
      .setVisible(true);
  }

  private updateFxPools(dtMs: number) {
    const sec = dtMs / 1000;
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (p.ageMs >= p.lifeMs) continue;
      p.ageMs += dtMs;
      if (p.ageMs >= p.lifeMs) {
        p.sprite.setVisible(false);
        continue;
      }
      const t = p.ageMs / p.lifeMs;
      p.sprite.x += p.vx * sec;
      p.sprite.y += p.vy * sec;
      p.sprite.setScale(FEEL.dust.startScale + (FEEL.dust.endScale - FEEL.dust.startScale) * t);
      p.sprite.setAlpha(FEEL.dust.alpha * (1 - t));
    }
    for (let i = 0; i < this.sparkPool.length; i++) {
      const s = this.sparkPool[i];
      if (s.ageMs >= s.lifeMs) continue;
      s.ageMs += dtMs;
      if (s.ageMs >= s.lifeMs) {
        s.sprite.setVisible(false);
        continue;
      }
      const t = s.ageMs / s.lifeMs;
      const scale = FEEL.parrySpark.startScale + (FEEL.parrySpark.endScale - FEEL.parrySpark.startScale) * (1 - (1 - t) * (1 - t));
      s.sprite.setScale(scale).setAlpha(1 - t);
    }
  }

  // ------------------------------------------------------------------ HUD

  private buildHud() {
    const { viewWidth, viewHeight } = BRAWLER;
    const hudItems: HudObject[] = [];
    const hud = <T extends HudObject>(object: T): T => {
      hudItems.push(object);
      return object;
    };

    // Top left: hearts, katana special pips, and live skill multiplier.
    const leftW = 318;
    hud(drawPanel(this, HUD_MARGIN + leftW / 2, HUD_MARGIN + 52, leftW, 104, { alpha: 0.88, radius: 12, accentTop: 0xef4444 }));
    this.hearts = [];
    for (let i = 0; i < BRAWLER.playerHealth; i++) {
      this.hearts.push(hud(this.add.image(HUD_MARGIN + 32 + i * HEART_STEP, HUD_MARGIN + 30, UI_HEART).setDisplaySize(30, 30)));
    }
    this.multiplierText = hud(
      this.add
        .text(HUD_MARGIN + leftW - 14, HUD_MARGIN + 30, '×1.0', { ...FONT, fontSize: '20px', fontStyle: 'bold', color: MUTED })
        .setOrigin(1, 0.5),
    );
    this.pips = [];
    for (let i = 0; i < BRAWLER.parriesForSpecial; i++) {
      this.pips.push(hud(this.add.image(HUD_MARGIN + 26 + i * PIP_STEP, HUD_MARGIN + 78, UI_PIP).setDisplaySize(22, 22)));
    }
    this.specialText = hud(
      this.add
        .text(HUD_MARGIN + 26 + BRAWLER.parriesForSpecial * PIP_STEP, HUD_MARGIN + 78, '', { ...FONT, fontSize: '14px', fontStyle: 'bold' })
        .setOrigin(0, 0.5),
    );
    const specialKey = uiTexture(this, 'special_badge');
    if (specialKey) {
      this.specialBadge = hud(this.add.image(HUD_MARGIN + 124, HUD_MARGIN + 78, specialKey).setDisplaySize(22, 22).setVisible(false));
      this.specialText.setX(HUD_MARGIN + 142);
    }

    // Top centre: dark glass countdown clock.
    hud(drawPanel(this, viewWidth / 2, HUD_MARGIN + 32, 168, 64, { alpha: 0.9, radius: 12, accentTop: 0x38bdf8 }));
    this.timerText = hud(
      this.add
        .text(viewWidth / 2, HUD_MARGIN + 33, '', { ...FONT, fontSize: '40px', fontStyle: 'bold', color: CREAM })
        .setOrigin(0.5),
    );

    // Top right: skill points + skewered ingredient count + sound indicator.
    const badgeW = 256;
    const badgeX = viewWidth - HUD_MARGIN - badgeW / 2;
    hud(drawPanel(this, badgeX, HUD_MARGIN + 38, badgeW, 76, { alpha: 0.9, radius: 12, accentTop: 0xf97316 }));
    hud(fitIcon(this.add.image(badgeX - badgeW / 2 + 32, HUD_MARGIN + 38, warriorIconTexture(this, this.warriorDef.id)), 48));
    hud(
      this.add
        .text(badgeX + badgeW / 2 - 16, HUD_MARGIN + 18, 'SKILL SCORE', { ...FONT, fontSize: '11px', fontStyle: 'bold', color: MUTED })
        .setOrigin(1, 0.5),
    );
    this.pointsText = hud(
      this.add
        .text(badgeX + badgeW / 2 - 16, HUD_MARGIN + 42, '0', { ...FONT, fontSize: '30px', fontStyle: 'bold', color: GOLD })
        .setOrigin(1, 0.5),
    );
    this.skewerText = hud(
      this.add
        .text(badgeX + badgeW / 2 - 16, HUD_MARGIN + 64, 'SKEWER × 0', { ...FONT, fontSize: '13px', fontStyle: 'bold', color: ORANGE })
        .setOrigin(1, 0.5),
    );

    hud(drawPanel(this, badgeX, HUD_MARGIN + 102, badgeW, 30, { alpha: 0.82, radius: 8, edgeWidth: 1.2 }));
    this.muteText = hud(
      this.add
        .text(viewWidth - HUD_MARGIN - 42, HUD_MARGIN + 102, '', { ...FONT, fontSize: '13px', fontStyle: 'bold', color: MUTED })
        .setOrigin(1, 0.5),
    );
    const soundKey = uiTexture(this, 'sound_on');
    if (soundKey) this.muteIcon = hud(this.add.image(viewWidth - HUD_MARGIN - 20, HUD_MARGIN + 102, soundKey).setDisplaySize(18, 18));
    this.updateMuteText();

    this.message = hud(
      this.add
        .text(viewWidth / 2, 168, '', { ...FONT, fontSize: '44px', fontStyle: 'bold', color: CREAM })
        .setOrigin(0.5)
        .setStroke('#050812', 6),
    );

    // Bottom: compact dark modern control bar.
    hud(drawPanel(this, viewWidth / 2, viewHeight - 24, 980, 32, { alpha: 0.82, radius: 8, edgeWidth: 1.2 }));
    hud(
      this.add
        .text(
          viewWidth / 2,
          viewHeight - 24,
          'WASD / ARROWS: MOVE     CLICK / J / SPACE: KATANA SLASH     RIGHT-CLICK / K: PARRY     ESC: PAUSE     M: AUDIO',
          { ...FONT, fontSize: '13px', color: MUTED },
        )
        .setOrigin(0.5),
    );

    // Advance arrow when wave cleared.
    const goLabel = this.add
      .text(-46, 0, 'ADVANCE', { ...FONT, fontSize: '26px', fontStyle: 'bold', color: ORANGE })
      .setOrigin(1, 0.5)
      .setStroke('#050812', 5);
    const goImage = this.add.image(0, 0, UI_ARROW).setDisplaySize(76, 56);
    this.goArrow = hud(this.add.container(viewWidth - HUD_MARGIN - 44, 336, [goLabel, goImage]));
    this.goArrow.setVisible(false);
    this.tweens.add({ targets: this.goArrow, alpha: 0.35, x: this.goArrow.x + 11, duration: 420, yoyo: true, repeat: -1 });

    this.hudRoot = this.add.container(0, 0, hudItems).setScrollFactor(0).setDepth(HUD_DEPTH);

    // Dark modern start/pause/finish overlay.
    const initialView = logicalViewport(this);
    this.overlayShade = this.add
      .rectangle(0, 0, initialView.width, initialView.height, 0x050812, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(OVERLAY_DEPTH);
    this.overlayPanel = drawPanel(this, viewWidth / 2, viewHeight / 2, 700, 300, {
      alpha: 0.96,
      radius: 14,
      edge: 0x334155,
      edgeWidth: 2,
      accentTop: 0xea580c,
    });
    this.overlayTitle = this.add
      .text(viewWidth / 2, viewHeight / 2 - 58, '', { ...FONT, fontSize: '46px', fontStyle: 'bold', color: CREAM, lineSpacing: 6 })
      .setOrigin(0.5);
    this.overlayBody = this.add
      .text(viewWidth / 2, viewHeight / 2 + 54, '', { ...FONT, fontSize: `${SIZE.body}px`, color: GOLD, lineSpacing: 8 })
      .setOrigin(0.5);
    this.overlayRoot = this.add
      .container(0, 0, [this.overlayPanel, this.overlayTitle, this.overlayBody])
      .setScrollFactor(0)
      .setDepth(OVERLAY_DEPTH + 1);
    this.hideOverlay();
  }

  private updateHud() {
    const player = this.player;
    const health = Math.max(player.health, 0);
    if (health !== this.lastHudHealth) {
      this.lastHudHealth = health;
      for (let i = 0; i < this.hearts.length; i++) {
        this.hearts[i].setTexture(i < health ? UI_HEART : UI_HEART_EMPTY);
      }
    }
    const timer = formatTimer(BRAWLER.roundDurationMs - this.elapsedMs);
    if (timer !== this.lastHudTimer) {
      this.lastHudTimer = timer;
      this.timerText.setText(timer);
    }
    if (this.combatPoints !== this.lastHudPoints) {
      this.lastHudPoints = this.combatPoints;
      this.pointsText.setText(formatPoints(this.combatPoints));
    }
    if (this.skewerScore !== this.lastHudSkewer) {
      this.lastHudSkewer = this.skewerScore;
      this.skewerText.setText(`SKEWER × ${this.skewerScore}`);
    }
    if (this.streak !== this.lastHudStreak) {
      this.lastHudStreak = this.streak;
      const mult = streakMultiplier(this.streak);
      this.multiplierText
        .setText(`×${mult.toFixed(2).replace(/\.00$/, '.0')}`)
        .setColor(mult >= 2 ? GOLD : mult > 1 ? CYAN : MUTED);
    }

    const lit = player.specialCharged ? this.pips.length : this.charge;
    if (lit !== this.lastHudPips) {
      this.lastHudPips = lit;
      for (let i = 0; i < this.pips.length; i++) {
        this.pips[i].setTexture(i < lit ? UI_PIP : UI_PIP_EMPTY);
      }
    }
    if (player.specialCharged !== this.lastHudSpecial) {
      this.lastHudSpecial = player.specialCharged;
      if (player.specialCharged) {
        this.specialText.setText('KATANA SLASH READY').setColor(GOLD);
      } else {
        this.specialText.setText('PARRY CHARGE').setColor(MUTED);
      }
      this.specialBadge?.setVisible(player.specialCharged);
    }
  }

  private updateMuteText() {
    this.muteText.setText(this.sfx.muted ? 'AUDIO MUTED (M)' : 'AUDIO ON (M)');
    const key = uiTexture(this, this.sfx.muted ? 'sound_off' : 'sound_on');
    if (key) this.muteIcon?.setTexture(key).setVisible(true);
  }

  private shake(preset: { ms: number; intensity: number }) {
    this.cameras.main.shake(preset.ms, preset.intensity, true);
  }

  private say(text: string) {
    this.tweens.killTweensOf(this.message);
    this.message.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.message, alpha: 0, delay: 500, duration: 250 });
  }

  private showOverlay(title: string, body: string) {
    this.overlayShade.setVisible(true);
    this.overlayPanel.setVisible(true);
    this.overlayTitle.setText(title).setVisible(true);
    this.overlayBody.setText(body).setVisible(true);
  }

  private hideOverlay() {
    this.overlayShade.setVisible(false);
    this.overlayPanel.setVisible(false);
    this.overlayTitle.setVisible(false);
    this.overlayBody.setVisible(false);
  }

  // -------------------------------------------------------------- run end

  private finishRun(survived: boolean) {
    if (this.over) return;
    this.over = true;
    this.canRestartAt = this.time.now + 800;
    this.updateHud();
    this.goArrow.setVisible(false);
    this.tweens.killTweensOf(this.message);
    this.message.setAlpha(0);

    const summary = this.getResult(survived);
    this.showOverlay(
      survived ? 'DAWN SURVIVED' : 'OVERWHELMED',
      `Skill Score: ${formatPoints(summary.breakdown.totalScore)}  ·  Grade ${summary.breakdown.grade}`,
    );
    this.time.delayedCall(BOOTH.endRunPauseMs, () => this.goToResults());
  }

  private goToResults() {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('results', this.getResult(this.player.health > 0));
  }

  getResult(survived: boolean): RunResult {
    const avgReactionMs = computeAvgReactionMs(this.reactionTimesMs);
    const remainingHealth = Math.max(0, this.player.health);
    const breakdown = computeScoreBreakdown({
      parryPoints: this.parryPoints,
      killPoints: this.killPoints,
      skewerPoints: this.skewerPoints,
      specialPoints: this.specialPoints,
      survived,
      remainingHealth,
      hitsTaken: this.hitsTaken,
      avgReactionMs,
      maxStreak: this.maxStreak,
    });
    return {
      warriorId: this.warriorDef.id,
      skewerScore: this.skewerScore,
      kills: this.kills,
      parries: this.parries,
      hitsTaken: this.hitsTaken,
      remainingHealth,
      avgReactionMs,
      maxParryStreak: this.maxStreak,
      survived,
      breakdown,
    };
  }

  private preciseNowMs(): number {
    const sinceFrame = Phaser.Math.Clamp(performance.now() - this.frameStartedAt, 0, REACTION_CLAMP_MS);
    return this.elapsedMs + sinceFrame;
  }
}
