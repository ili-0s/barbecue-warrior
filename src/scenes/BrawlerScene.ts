import Phaser from 'phaser';
import { BOOTH, BRAWLER, FEEL } from '../config';
import { AttackTokenManager } from '../combat/AttackTokenManager';
import { EnemyBrain, type BrainPhase, type BrainWorld } from '../combat/EnemyBrain';
import { HitStop, parryLabel, pickupLabel } from '../combat/feel';
import { computeAvgReactionMs, formatTimer, healForPickup, inBrawlerReach, waveDifficulty } from '../combat/rules';
import { isBehindCamera, recycleX, shouldSpawnWave, spawnCount, type SpawnRules } from '../combat/waves';
import { getIngredient, spawnPool, type IngredientDef } from '../data/roster';
import { BrawlerFighter, type BrawlerState } from '../entities/BrawlerFighter';
import { FloatingTextPool } from '../entities/FloatingText';
import { IngredientPickup } from '../entities/IngredientPickup';
import type { SoundFX } from '../audio/SoundFX';
import { CREAM, FONT, GOLD, SIZE, drawPanel, getSfx } from './ui';
import { IdleTimer } from '../services/idle';
import { Valley } from '../art/Valley';
import { viewportOffset } from '../art/valleyLayout';
import {
  UI_ARROW,
  UI_HEART,
  UI_HEART_EMPTY,
  UI_PIP,
  UI_PIP_EMPTY,
  bodyArt,
  fitIcon,
  iconTexture,
  uiTexture,
} from '../art/textures';

interface Enemy {
  def: IngredientDef;
  fighter: BrawlerFighter;
  brain: EnemyBrain;
  alive: boolean;
}

// What a finished run hands to the results screen.
export interface RunResult {
  ingredientId: string;
  skewerScore: number;
  avgReactionMs: number | null; // null when nothing was parried
  maxParryStreak: number;
  survived: boolean; // false if health ran out before the clock did
}

type KeyName =
  | 'up' | 'down' | 'left' | 'right'
  | 'arrowUp' | 'arrowDown' | 'arrowLeft' | 'arrowRight'
  | 'strike' | 'strikeAlt' | 'parry' | 'pause' | 'mute';

// How each AI phase looks on screen.
const PHASE_TO_STATE: Record<BrainPhase, BrawlerState> = {
  flank: 'ready',
  approach: 'ready',
  windup: 'windup',
  lunge: 'lunge',
  recover: 'recover',
  stunned: 'stunned',
  hurt: 'hurt',
};

const FLOAT_DEPTH = 4500; // floating text sits above every fighter but under the HUD
const HUD_DEPTH = 5000;
const REACTION_CLAMP_MS = 250; // longest gap trusted between a frame start and a key press
const OVERLAY_DEPTH = 6000;

// HUD layout, in canvas pixels (1280x720).
const HUD_MARGIN = 27;
const HEART_STEP = 41;
const PIP_STEP = 33;

type HudObject =
  | Phaser.GameObjects.Text
  | Phaser.GameObjects.Image
  | Phaser.GameObjects.Graphics
  | Phaser.GameObjects.Container
  | Phaser.GameObjects.Rectangle;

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
  streak = 0; // parries in a row without getting hit
  maxStreak = 0;
  charge = 0; // parries banked toward the special attack
  reactionTimesMs: number[] = [];

  private playerDef: IngredientDef = getIngredient('paneer');
  private tokens!: AttackTokenManager;
  private nextEnemyId = 0;
  private lastSpawnX = 0; // where the player stood at the last spawn
  private lastSpawnAtMs = 0;
  private parryPressedAtMs = 0;
  private frameStartedAt = 0;
  private canRestartAt = 0;
  private leaving = false; // the run is over and we are already heading to Results or Home
  private pauseIdle = new IdleTimer(BOOTH.idleResetMs);
  private valley!: Valley;
  private hitStop = new HitStop();
  private floaters!: FloatingTextPool;
  private sfx!: SoundFX;
  private keys!: Record<KeyName, Phaser.Input.Keyboard.Key>;

  private hearts: Phaser.GameObjects.Image[] = [];
  private pips: Phaser.GameObjects.Image[] = [];
  private lastHudHealth = -1;
  private lastHudTimer = '';
  private lastHudScore = -1;
  private lastHudPips = -1;
  private lastHudSpecial: boolean | null = null;
  private specialText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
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

  // Runs on every start and restart, before create().
  init(data: { ingredientId?: string }) {
    this.playerDef = getIngredient(data?.ingredientId ?? 'paneer');
    this.enemies = [];
    this.pickups = [];
    this.started = false;
    this.paused = false;
    this.over = false;
    this.elapsedMs = 0;
    this.skewerScore = 0;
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
    this.lastHudHealth = -1;
    this.lastHudTimer = '';
    this.lastHudScore = -1;
    this.lastHudPips = -1;
    this.lastHudSpecial = null;
  }

  create() {
    this.valley = new Valley(this);
    this.floaters = new FloatingTextPool(this, FLOAT_DEPTH);
    this.sfx = getSfx(this);

    const { extraX, extraY } = this.viewOffset();
    this.cameras.main.setScroll(-extraX, -extraY);

    this.tokens = new AttackTokenManager(BRAWLER.maxAttackers, BRAWLER.attackGapMs);
    const startY = (BRAWLER.floorMinY + BRAWLER.floorMaxY) / 2;
    this.player = new BrawlerFighter(this, BRAWLER.playerStartX, startY, this.playerDef.look, {
      health: BRAWLER.playerHealth,
      carriesSkewer: true,
      ingredientId: this.playerDef.id,
      bodyArt: bodyArt(this, this.playerDef.id),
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
    this.showOverlay('BARBECUE WARRIOR\nSkewer Gauntlet', 'Click or press any key to start');
  }

  // Runs about 60 times a second. This is the "game loop".
  update(_time: number, delta: number) {
    // Leaving Pause untouched ends the run, and the booth goes back Home.
    if (this.paused && !this.over && !this.leaving && this.pauseIdle.tick(delta)) {
      this.leaving = true;
      this.scene.start('home');
      return;
    }
    if (!this.started || this.paused || this.over) {
      const idleFrame = Math.min(delta, 50);
      this.valley.update(this.cameras.main.scrollX, idleFrame);
      this.floaters.update(idleFrame);
      return;
    }

    // A long stall (such as switching browser tabs) must not skip the game ahead.
    const frame = Math.min(delta, 50);
    this.floaters.update(frame);

    // Hit-stop: the action freezes for a few frames when something lands.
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

    // Act on the key press itself, so that a very quick tap still counts.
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

    // Right click is the parry, so the browser's menu must not pop up.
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
    if (this.paused) this.showOverlay('PAUSED', 'Press Esc to carry on\nLeave it idle and the run ends');
    else this.hideOverlay();
  }

  // --------------------------------------------------------------- player

  private movePlayer(dt: number) {
    const player = this.player;
    const keys = this.keys;
    const camera = this.cameras.main;
    const seconds = dt / 1000;

    if (player.state === 'lunge') {
      // The special attack carries you forward.
      player.x += player.facing * BRAWLER.specialLungeSpeed * seconds;
    } else if (player.state === 'ready' || player.state === 'parry' || player.state === 'cooldown') {
      // -1, 0 or 1 on each axis. Attacking or flinching roots you to the spot.
      const dirX =
        Number(keys.right.isDown || keys.arrowRight.isDown) - Number(keys.left.isDown || keys.arrowLeft.isDown);
      const dirY = Number(keys.down.isDown || keys.arrowDown.isDown) - Number(keys.up.isDown || keys.arrowUp.isDown);
      const diagonal = dirX !== 0 && dirY !== 0 ? Math.SQRT1_2 : 1;

      player.x += dirX * BRAWLER.walkSpeedX * diagonal * seconds;
      player.y += dirY * BRAWLER.walkSpeedY * diagonal * seconds;
      if (dirX !== 0) player.facing = dirX > 0 ? 1 : -1;
    }

    // Stay on the floor band, and on screen: the left edge never lets you back out.
    const viewW = this.scale.width || BRAWLER.viewWidth;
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

  // Attack direction: if nothing can be hit the way you face but something
  // can be hit behind you, turn round first.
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
      case 'parry': // the window closed and nothing was caught
        player.setState('cooldown', BRAWLER.parryCooldownMs);
        break;
      default:
        player.setState('ready');
    }
  }

  // A normal strike hits the nearest enemy in reach and in your lane.
  private resolveStrike() {
    const player = this.player;
    let nearest: Enemy | null = null;
    for (const enemy of this.enemies) {
      if (!enemy.alive || !inBrawlerReach(player, enemy.fighter, BRAWLER.reach, BRAWLER.laneTolerance)) continue;
      if (!nearest || Math.abs(enemy.fighter.x - player.x) < Math.abs(nearest.fighter.x - player.x)) nearest = enemy;
    }
    if (!nearest) return;

    const stunned = nearest.brain.phase === 'stunned';
    this.damageEnemy(nearest, stunned ? BRAWLER.stunnedDamage : BRAWLER.strikeDamage);
  }

  // The Skewer Lunge pierces every enemy ahead of you in the lane.
  private resolveSpecial() {
    const player = this.player;
    let hits = 0;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (!inBrawlerReach(player, enemy.fighter, BRAWLER.specialReach, BRAWLER.specialLaneTolerance)) continue;
      this.damageEnemy(enemy, BRAWLER.specialDamage);
      hits += 1;
    }
    this.say(hits > 1 ? `SKEWER LUNGE x${hits}!` : 'SKEWER LUNGE!');
  }

  private damagePlayer() {
    const player = this.player;
    player.health -= 1;
    player.invulnerableMs = BRAWLER.hurtInvulnMs;
    player.flashHit();
    player.setState('hurt', BRAWLER.hurtMs); // getting hit cancels your own move

    // Getting hit breaks the streak and loses the special charge.
    this.streak = 0;
    this.charge = 0;
    player.specialCharged = false;
    this.say('Ouch!');
    this.sfx.hurt();
    this.hitStop.trigger(FEEL.hitStopMs.hurt);
    this.shake(FEEL.shake.hurt);

    if (player.health <= 0) this.finishRun(false);
  }

  // -------------------------------------------------------------- enemies

  private updateEnemies(dt: number) {
    const camera = this.cameras.main;
    const viewW = this.scale.width || BRAWLER.viewWidth;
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

  // Called every frame of an enemy's thrust, and once more as it ends.
  private resolveLunge(enemy: Enemy, thrustEnded: boolean) {
    const { brain, fighter, def } = enemy;
    const player = this.player;

    // A parry catches the thrust as soon as it is on course to reach you.
    const stillToTravel = thrustEnded ? 0 : (def.stats.lungeSpeed * Math.max(brain.timeLeft, 0)) / 1000;
    const onCourse = inBrawlerReach(fighter, player, BRAWLER.enemyReach + stillToTravel, BRAWLER.laneTolerance);
    if (onCourse && player.state === 'parry') {
      this.onParry(enemy);
      return;
    }

    // Otherwise it lands when it ends, unless you stepped out of reach or out of the lane.
    if (thrustEnded && onCourse && player.invulnerableMs <= 0) this.damagePlayer();
  }

  private onParry(enemy: Enemy) {
    const player = this.player;

    // Reaction time: from the start of the enemy's red flash to your parry click.
    const reactionMs = Math.max(0, this.parryPressedAtMs - enemy.brain.windupStartMs);
    this.reactionTimesMs.push(reactionMs);

    this.streak += 1;
    this.maxStreak = Math.max(this.maxStreak, this.streak);
    enemy.brain.stun(BRAWLER.enemyStunMs);
    player.setState('ready'); // a clean parry has no cooldown

    const wasCharged = player.specialCharged;
    this.charge = Math.min(this.charge + 1, BRAWLER.parriesForSpecial);
    player.specialCharged = this.charge >= BRAWLER.parriesForSpecial;

    // Feedback: a freeze frame, a little shake, a clang and the reaction time over the player.
    this.hitStop.trigger(FEEL.hitStopMs.parry);
    this.shake(FEEL.shake.parry);
    this.sfx.parry();
    this.floaters.show(player.x, player.headY, parryLabel(reactionMs), '#7fd4ff');
    if (player.specialCharged && !wasCharged) {
      this.sfx.specialReady();
      this.floaters.show(player.x, player.headY, 'SPECIAL READY!', '#ffc93c');
    }
  }

  private damageEnemy(enemy: Enemy, amount: number) {
    const { fighter, brain } = enemy;
    fighter.health -= amount;
    fighter.flashHit();
    this.sfx.hit();

    if (fighter.health <= 0) {
      this.killEnemy(enemy);
    } else {
      this.hitStop.trigger(FEEL.hitStopMs.hit);
      if (brain.hurt(BRAWLER.enemyHurtMs)) fighter.x += this.player.facing * BRAWLER.hitKnockback;
    }
  }

  // A beaten enemy leaves its ingredient on the floor where it stood.
  private killEnemy(enemy: Enemy) {
    enemy.alive = false;
    enemy.brain.dispose();
    this.pickups.push(new IngredientPickup(this, enemy.fighter.x, enemy.fighter.y, enemy.def, iconTexture(this, enemy.def.id)));
    enemy.fighter.playDeath(BRAWLER.enemyDeathMs);
    this.hitStop.trigger(FEEL.hitStopMs.kill);
    this.shake(FEEL.shake.kill);
  }

  // Enemies that are free to walk shuffle apart instead of standing in one pile.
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

    // Nobody left to fight: nudge the player onward.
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

  // An enemy left behind the camera is moved back to just beyond the right
  // edge, so running right can never leave the alive cap full of stragglers.
  private recycleStragglers() {
    const camera = this.cameras.main;
    const viewW = this.scale.width || BRAWLER.viewWidth;
    for (const enemy of this.enemies) {
      if (!isBehindCamera(enemy.fighter.x, camera.scrollX, BRAWLER.offscreenMarginPx)) continue;
      enemy.fighter.x = recycleX(camera.scrollX, viewW, BRAWLER.spawnAheadPx);
      enemy.fighter.y = Phaser.Math.Between(BRAWLER.floorMinY, BRAWLER.floorMaxY);
      enemy.brain.reset();
    }
  }

  // Enemies arrive in groups of 2-3, just beyond the right edge of the screen.
  private spawnWave() {
    this.lastSpawnX = this.player.x;
    this.lastSpawnAtMs = this.elapsedMs;

    const difficulty = waveDifficulty(this.elapsedMs, BRAWLER.roundDurationMs);
    const pool = spawnPool(difficulty, this.playerDef.id);
    const wanted = Phaser.Math.Between(BRAWLER.waveSize.min, BRAWLER.waveSize.max);
    const count = spawnCount(wanted, this.enemies.length, BRAWLER.maxAliveEnemies);
    const viewW = this.scale.width || BRAWLER.viewWidth;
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
      });
      const brain = new EnemyBrain(this.nextEnemyId++, fighter, def.stats, this.tokens);
      this.enemies.push({ def, fighter, brain, alive: true });
    }
  }

  // -------------------------------------------------------------- pickups

  private updatePickups(dt: number) {
    const player = this.player;
    this.pickups = this.pickups.filter((pickup) => {
      if (!pickup.update(dt)) return false; // it blinked out
      if (!pickup.isTouching(player)) return true;

      this.collect(pickup);
      return false;
    });
  }

  private collect(pickup: IngredientPickup) {
    const player = this.player;
    this.skewerScore += 1;
    player.addToSkewer(iconTexture(this, pickup.ingredient.id));
    this.sfx.pickup();
    this.floaters.show(player.x, player.headY, pickupLabel(pickup.ingredient.name), '#ffe08a');

    const heal = healForPickup(this.skewerScore, BRAWLER.healEveryPickups, BRAWLER.healAmount);
    player.health = Math.min(player.maxHealth, player.health + heal);
    pickup.destroy();
  }

  // --------------------------------------------------- camera & background

  // The camera only ever moves right, easing toward the player.
  private updateCamera(dt: number) {
    const camera = this.cameras.main;
    const { extraX } = this.viewOffset();
    const goal = Math.max(camera.scrollX, this.player.x - (BRAWLER.cameraAnchorX + extraX));
    const ease = 1 - Math.exp((-BRAWLER.cameraFollowRate * dt) / 1000);
    camera.scrollX += (goal - camera.scrollX) * ease;
  }

  private viewOffset() {
    return viewportOffset(
      this.scale.width || BRAWLER.viewWidth,
      this.scale.height || BRAWLER.viewHeight,
      BRAWLER.viewWidth,
      BRAWLER.viewHeight,
    );
  }

  private applyViewportLayout() {
    const { extraX, extraY } = this.viewOffset();
    this.cameras.main.scrollY = -extraY;
    this.hudRoot?.setPosition(extraX, extraY);
    this.overlayRoot?.setPosition(extraX, extraY);
    this.overlayShade?.setSize(this.scale.width || BRAWLER.viewWidth, this.scale.height || BRAWLER.viewHeight);
  }

  // ------------------------------------------------------------------ HUD

  private buildHud() {
    const { viewWidth, viewHeight } = BRAWLER;
    const hudItems: HudObject[] = [];
    const hud = <T extends HudObject>(object: T): T => {
      hudItems.push(object);
      return object;
    };

    // Top left: hearts, and the parry meter that charges the special.
    const leftW = Math.max(BRAWLER.playerHealth, BRAWLER.parriesForSpecial + 3) * HEART_STEP + 37;
    hud(drawPanel(this, HUD_MARGIN + leftW / 2, HUD_MARGIN + 55, leftW, 109, { alpha: 0.82, radius: 16 }));
    this.hearts = [];
    for (let i = 0; i < BRAWLER.playerHealth; i++) {
      this.hearts.push(hud(this.add.image(HUD_MARGIN + 35 + i * HEART_STEP, HUD_MARGIN + 33, UI_HEART).setDisplaySize(36, 35)));
    }
    this.pips = [];
    for (let i = 0; i < BRAWLER.parriesForSpecial; i++) {
      this.pips.push(hud(this.add.image(HUD_MARGIN + 29 + i * PIP_STEP, HUD_MARGIN + 83, UI_PIP).setDisplaySize(25, 25)));
    }
    this.specialText = hud(
      this.add
        .text(HUD_MARGIN + 29 + BRAWLER.parriesForSpecial * PIP_STEP, HUD_MARGIN + 83, '', { ...FONT, fontSize: `${SIZE.hint}px`, fontStyle: 'bold' })
        .setOrigin(0, 0.5),
    );

    // Top centre: the countdown.
    hud(drawPanel(this, viewWidth / 2, HUD_MARGIN + 29, 187, 67, { alpha: 0.84, radius: 20 }));
    this.timerText = hud(
      this.add
        .text(viewWidth / 2, HUD_MARGIN + 29, '', { ...FONT, fontSize: '45px', fontStyle: 'bold', color: CREAM })
        .setOrigin(0.5)
        .setStroke('#1b1226', 5),
    );

    // Top right: the skewer count badge, and the sound switch under it.
    const badgeW = 200;
    const badgeX = viewWidth - HUD_MARGIN - badgeW / 2;
    hud(drawPanel(this, badgeX, HUD_MARGIN + 29, badgeW, 67, { alpha: 0.84, radius: 20 }));
    hud(fitIcon(this.add.image(badgeX - badgeW / 2 + 37, HUD_MARGIN + 29, iconTexture(this, this.playerDef.id)), 43));
    this.scoreText = hud(
      this.add
        .text(badgeX + badgeW / 2 - 19, HUD_MARGIN + 29, '', { ...FONT, fontSize: '37px', fontStyle: 'bold', color: GOLD })
        .setOrigin(1, 0.5)
        .setStroke('#1b1226', 5),
    );
    hud(drawPanel(this, badgeX, HUD_MARGIN + 85, badgeW, 31, { alpha: 0.72, radius: 15, edgeWidth: 1.5 }));
    this.muteText = hud(
      this.add
        .text(viewWidth - HUD_MARGIN - 43, HUD_MARGIN + 85, '', { ...FONT, fontSize: `${SIZE.hint}px`, fontStyle: 'bold', color: CREAM })
        .setOrigin(1, 0.5),
    );
    const soundKey = uiTexture(this, 'sound_on');
    if (soundKey) this.muteIcon = hud(this.add.image(viewWidth - HUD_MARGIN - 21, HUD_MARGIN + 85, soundKey).setDisplaySize(21, 21));
    this.updateMuteText();

    const specialKey = uiTexture(this, 'special_badge');
    if (specialKey) {
      this.specialBadge = hud(this.add.image(HUD_MARGIN + 144, HUD_MARGIN + 83, specialKey).setDisplaySize(23, 23).setVisible(false));
      this.specialText.setX(HUD_MARGIN + 163);
    }

    this.message = hud(
      this.add
        .text(viewWidth / 2, 180, '', { ...FONT, fontSize: '51px', fontStyle: 'bold', color: CREAM })
        .setOrigin(0.5)
        .setStroke('#1b1226', 7),
    );

    // Bottom: one compact line of controls.
    hud(drawPanel(this, viewWidth / 2, viewHeight - 25, 1040, 35, { alpha: 0.7, radius: 17, edgeWidth: 1.5 }));
    hud(
      this.add
        .text(
          viewWidth / 2,
          viewHeight - 25,
          'WASD / Arrows: move     Click / J / Space: strike     Right-click / K: parry the red flash     Esc: pause     M: sound',
          { ...FONT, fontSize: `${SIZE.hint}px`, color: CREAM },
        )
        .setOrigin(0.5),
    );

    // Shown after a wave is beaten, to keep the player moving right.
    const goLabel = this.add
      .text(-49, 0, 'GO', { ...FONT, fontSize: '48px', fontStyle: 'bold', color: GOLD })
      .setOrigin(1, 0.5)
      .setStroke('#1b1226', 7);
    const goImage = this.add.image(0, 0, UI_ARROW).setDisplaySize(88, 64);
    this.goArrow = hud(this.add.container(viewWidth - HUD_MARGIN - 44, 333, [goLabel, goImage]));
    this.goArrow.setVisible(false);
    this.tweens.add({ targets: this.goArrow, alpha: 0.35, x: this.goArrow.x + 11, duration: 420, yoyo: true, repeat: -1 });

    this.hudRoot = this.add.container(0, 0, hudItems).setScrollFactor(0).setDepth(HUD_DEPTH);

    // Pause and start-of-run panel.
    this.overlayShade = this.add
      .rectangle(0, 0, this.scale.width || viewWidth, this.scale.height || viewHeight, 0x000000, 0.6)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(OVERLAY_DEPTH);
    this.overlayPanel = drawPanel(this, viewWidth / 2, viewHeight / 2, 733, 360, { alpha: 0.94, radius: 29, edgeWidth: 4 });
    this.overlayTitle = this.add
      .text(viewWidth / 2, viewHeight / 2 - 87, '', { ...FONT, fontSize: `${SIZE.title}px`, fontStyle: 'bold', color: CREAM, lineSpacing: 5 })
      .setOrigin(0.5)
      .setStroke('#1b1226', 7);
    this.overlayBody = this.add
      .text(viewWidth / 2, viewHeight / 2 + 73, '', { ...FONT, fontSize: `${SIZE.body}px`, color: GOLD, lineSpacing: 8 })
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
    if (this.skewerScore !== this.lastHudScore) {
      this.lastHudScore = this.skewerScore;
      this.scoreText.setText(`× ${this.skewerScore}`);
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
        this.specialText.setText('SPECIAL READY!').setColor(GOLD);
      } else {
        this.specialText.setText('PARRY STREAK').setColor(CREAM);
      }
      this.specialBadge?.setVisible(player.specialCharged);
    }
  }

  private updateMuteText() {
    this.muteText.setText(this.sfx.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)');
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

  // The run ends when the clock hits 0:00 or the player's health does.
  private finishRun(survived: boolean) {
    if (this.over) return;
    this.over = true;
    this.canRestartAt = this.time.now + 800; // ignore panic clicks
    this.updateHud();
    this.goArrow.setVisible(false);
    this.tweens.killTweensOf(this.message);
    this.message.setAlpha(0);

    // A short banner, then the Results screen takes over.
    this.showOverlay(survived ? "TIME'S UP!" : 'YOU GOT GRILLED!', `Skewer Score: ${this.skewerScore}`);
    this.time.delayedCall(BOOTH.endRunPauseMs, () => this.goToResults());
  }

  private goToResults() {
    if (this.leaving) return;
    this.leaving = true;
    this.scene.start('results', this.getResult(this.player.health > 0));
  }

  getResult(survived: boolean): RunResult {
    return {
      ingredientId: this.playerDef.id,
      skewerScore: this.skewerScore,
      avgReactionMs: computeAvgReactionMs(this.reactionTimesMs),
      maxParryStreak: this.maxStreak,
      survived,
    };
  }

  // Game time right now. Key presses arrive between frames, so the time since
  // the frame began is added on: reaction times are not rounded to whole frames.
  private preciseNowMs(): number {
    // frameStartedAt only moves on frames where the game advanced, so a parry
    // pressed during a hit-stop still counts the time spent frozen.
    const sinceFrame = Phaser.Math.Clamp(performance.now() - this.frameStartedAt, 0, REACTION_CLAMP_MS);
    return this.elapsedMs + sinceFrame;
  }
}
