import Phaser from 'phaser';
import { BOOTH, BRAWLER } from '../config';
import { AttackTokenManager } from '../combat/AttackTokenManager';
import { EnemyBrain, type BrainPhase, type BrainWorld } from '../combat/EnemyBrain';
import { computeAvgReactionMs, formatTimer, healForPickup, inBrawlerReach, waveDifficulty } from '../combat/rules';
import { isBehindCamera, recycleX, shouldSpawnWave, spawnCount, type SpawnRules } from '../combat/waves';
import { getIngredient, spawnPool, type IngredientDef } from '../data/roster';
import { BrawlerFighter, type BrawlerState } from '../entities/BrawlerFighter';
import { IngredientPickup } from '../entities/IngredientPickup';
import { IdleTimer } from '../services/idle';

interface Enemy {
  def: IngredientDef;
  fighter: BrawlerFighter;
  brain: EnemyBrain;
  alive: boolean;
}

// A background strip that repeats forever. It is drawn a little wider than
// the screen and slid back by one period whenever it has scrolled that far.
interface LoopLayer {
  graphics: Phaser.GameObjects.Graphics;
  period: number;
  parallax: number; // 0 = fixed to the screen, 1 = moves with the floor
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
  | 'strike' | 'strikeAlt' | 'parry' | 'pause';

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

const HUD_DEPTH = 5000;
const OVERLAY_DEPTH = 6000;
const FONT = { fontFamily: 'sans-serif', color: '#ffffff', align: 'center' };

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
  private layers: LoopLayer[] = [];
  private keys!: Record<KeyName, Phaser.Input.Keyboard.Key>;

  private heartsText!: Phaser.GameObjects.Text;
  private specialText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private goText!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private overlayShade!: Phaser.GameObjects.Rectangle;
  private overlayText!: Phaser.GameObjects.Text;

  constructor() {
    super('brawler');
  }

  // Runs on every start and restart, before create().
  init(data: { ingredientId?: string }) {
    this.playerDef = getIngredient(data?.ingredientId ?? 'paneer');
    this.enemies = [];
    this.pickups = [];
    this.layers = [];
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
  }

  create() {
    this.buildBackground();

    this.tokens = new AttackTokenManager(BRAWLER.maxAttackers, BRAWLER.attackGapMs);
    const startY = (BRAWLER.floorMinY + BRAWLER.floorMaxY) / 2;
    this.player = new BrawlerFighter(this, 220, startY, this.playerDef.look, {
      health: BRAWLER.playerHealth,
      carriesSkewer: true,
    });

    this.buildHud();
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
    if (!this.started || this.paused || this.over) return;

    // A long stall (such as switching browser tabs) must not skip the game ahead.
    const dt = Math.min(delta, 50);
    this.elapsedMs += dt;
    this.frameStartedAt = performance.now();

    this.movePlayer(dt);
    if (this.player.tick(dt)) this.nextPlayerState();
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateWaves();
    this.updateCamera(dt);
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
    }) as typeof this.keys;

    // Act on the key press itself, so that a very quick tap still counts.
    this.keys.strike.on('down', () => this.onButton('strike'));
    this.keys.strikeAlt.on('down', () => this.onButton('strike'));
    this.keys.parry.on('down', () => this.onButton('parry'));
    this.keys.pause.on('down', () => this.togglePause());
    keyboard.on('keydown', (event: KeyboardEvent) => {
      this.pauseIdle.touch();
      if (!this.started && event.key !== 'Escape') this.beginRun();
    });

    // Right click is the parry, so the browser's menu must not pop up.
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', () => this.pauseIdle.touch());
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.pauseIdle.touch();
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
    const minX = camera.scrollX + BRAWLER.leftMargin;
    const maxX = camera.scrollX + BRAWLER.viewWidth - BRAWLER.rightMargin;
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
      this.resolveSpecial();
    } else {
      this.faceTarget(BRAWLER.reach, BRAWLER.laneTolerance);
      player.setState('windup', BRAWLER.strikeWindupMs);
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

    if (player.health <= 0) this.finishRun(false);
  }

  // -------------------------------------------------------------- enemies

  private updateEnemies(dt: number) {
    const camera = this.cameras.main;
    const world: BrainWorld = {
      nowMs: this.elapsedMs,
      difficulty: waveDifficulty(this.elapsedMs, BRAWLER.roundDurationMs),
      target: this.player,
      bounds: {
        minX: camera.scrollX + 30,
        maxX: camera.scrollX + BRAWLER.viewWidth + 400,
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

    const parryText = `PARRY! ${Math.round(reactionMs)}ms`;
    this.say(player.specialCharged && !wasCharged ? `${parryText}\nSPECIAL READY!` : parryText);
  }

  private damageEnemy(enemy: Enemy, amount: number) {
    const { fighter, brain } = enemy;
    fighter.health -= amount;
    fighter.flashHit();

    if (fighter.health <= 0) {
      this.killEnemy(enemy);
    } else if (brain.hurt(BRAWLER.enemyHurtMs)) {
      fighter.x += this.player.facing * BRAWLER.hitKnockback;
    }
  }

  // A beaten enemy leaves its ingredient on the floor where it stood.
  private killEnemy(enemy: Enemy) {
    enemy.alive = false;
    enemy.brain.dispose();
    this.pickups.push(new IngredientPickup(this, enemy.fighter.x, enemy.fighter.y, enemy.def));
    enemy.fighter.playDeath(BRAWLER.enemyDeathMs);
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
    this.goText.setVisible(this.enemies.length === 0);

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
    for (const enemy of this.enemies) {
      if (!isBehindCamera(enemy.fighter.x, camera.scrollX, BRAWLER.offscreenMarginPx)) continue;
      enemy.fighter.x = recycleX(camera.scrollX, BRAWLER.viewWidth, BRAWLER.spawnAheadPx);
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
    const edgeX = this.cameras.main.scrollX + BRAWLER.viewWidth + BRAWLER.spawnAheadPx;

    for (let i = 0; i < count; i++) {
      const def = Phaser.Utils.Array.GetRandom(pool);
      const x = edgeX + i * BRAWLER.spawnSpacingPx;
      const y = Phaser.Math.Between(BRAWLER.floorMinY, BRAWLER.floorMaxY);
      const fighter = new BrawlerFighter(this, x, y, def.look, {
        health: def.stats.hp,
        facing: -1,
        telegraphs: true,
        showHealthBar: true,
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
    player.addToSkewer(pickup.ingredient.look.colour);

    const heal = healForPickup(this.skewerScore, BRAWLER.healEveryPickups, BRAWLER.healAmount);
    player.health = Math.min(player.maxHealth, player.health + heal);
    pickup.destroy();
  }

  // --------------------------------------------------- camera & background

  // The camera only ever moves right, easing toward the player.
  private updateCamera(dt: number) {
    const camera = this.cameras.main;
    const goal = Math.max(camera.scrollX, this.player.x - BRAWLER.cameraAnchorX);
    const ease = 1 - Math.exp((-BRAWLER.cameraFollowRate * dt) / 1000);
    camera.scrollX += (goal - camera.scrollX) * ease;

    for (const layer of this.layers) {
      layer.graphics.x = -((camera.scrollX * layer.parallax) % layer.period);
    }
  }

  // Placeholder street made of flat shapes. Each layer is a short pattern
  // that repeats, so the street never ends however far the player walks.
  private buildBackground() {
    const { viewWidth, viewHeight, floorMinY } = BRAWLER;
    const floorTop = floorMinY - 22;

    this.add.rectangle(0, 0, viewWidth, viewHeight, 0x15101f).setOrigin(0).setScrollFactor(0).setDepth(-1000);

    // Distant buildings
    this.addLoopLayer(480, 0.15, -900, (g, x) => {
      g.fillStyle(0x241b36);
      g.fillRect(x + 10, 150, 110, floorTop - 150);
      g.fillRect(x + 140, 105, 90, floorTop - 105);
      g.fillRect(x + 250, 170, 130, floorTop - 170);
      g.fillRect(x + 400, 130, 70, floorTop - 130);
      g.fillStyle(0xe8b04a, 0.7);
      g.fillRect(x + 30, 175, 10, 14);
      g.fillRect(x + 160, 135, 10, 14);
      g.fillRect(x + 195, 190, 10, 14);
      g.fillRect(x + 300, 200, 10, 14);
      g.fillRect(x + 420, 160, 10, 14);
    });

    // Street stalls
    this.addLoopLayer(640, 0.5, -800, (g, x) => {
      g.fillStyle(0x4a2c2a);
      g.fillRect(x + 60, 215, 240, floorTop - 215);
      g.fillStyle(0xb5382a);
      g.fillRect(x + 40, 195, 280, 28);
      g.fillStyle(0x3d2b3a);
      g.fillRect(x + 390, 230, 200, floorTop - 230);
      g.fillStyle(0xd98b2b);
      g.fillRect(x + 372, 212, 236, 26);
      g.fillStyle(0xff8a3c, 0.8);
      g.fillCircle(x + 345, floorTop - 14, 14); // tandoor glow
    });

    // The floor, with paving seams that show how fast you are moving
    this.add.rectangle(0, floorTop, viewWidth, viewHeight - floorTop, 0x3a2a22).setOrigin(0).setScrollFactor(0).setDepth(-710);
    this.addLoopLayer(160, 1, -700, (g, x) => {
      g.fillStyle(0x5a4234);
      g.fillRect(x, floorTop, 160, 4);
      g.lineStyle(2, 0x2c1f19);
      g.lineBetween(x + 40, floorTop + 4, x - 30, viewHeight);
    });
  }

  private addLoopLayer(
    period: number,
    parallax: number,
    depth: number,
    drawTile: (graphics: Phaser.GameObjects.Graphics, x: number) => void,
  ) {
    const graphics = this.add.graphics().setScrollFactor(0).setDepth(depth);
    const tiles = Math.ceil(BRAWLER.viewWidth / period) + 2;
    for (let i = 0; i < tiles; i++) drawTile(graphics, i * period);
    this.layers.push({ graphics, period, parallax });
  }

  // ------------------------------------------------------------------ HUD

  private buildHud() {
    const { viewWidth, viewHeight } = BRAWLER;
    const hud = (text: Phaser.GameObjects.Text) => text.setScrollFactor(0).setDepth(HUD_DEPTH);

    this.heartsText = hud(this.add.text(20, 14, '', { ...FONT, fontSize: '30px', color: '#ff5a5a' }));
    this.specialText = hud(this.add.text(20, 54, '', { ...FONT, fontSize: '20px' }));
    this.timerText = hud(this.add.text(viewWidth / 2, 10, '', { ...FONT, fontSize: '42px', fontStyle: 'bold' }));
    this.timerText.setOrigin(0.5, 0);
    this.scoreText = hud(this.add.text(viewWidth - 20, 14, '', { ...FONT, fontSize: '28px', fontStyle: 'bold' }));
    this.scoreText.setOrigin(1, 0);
    this.message = hud(this.add.text(viewWidth / 2, 130, '', { ...FONT, fontSize: '38px', fontStyle: 'bold' }));
    this.message.setOrigin(0.5);

    hud(
      this.add.text(
        viewWidth / 2,
        viewHeight - 14,
        'WASD / ARROWS: move      LEFT CLICK / J / SPACE: strike      RIGHT CLICK / K: parry the red flash      ESC: pause',
        { ...FONT, fontSize: '14px' },
      ),
    )
      .setOrigin(0.5, 1)
      .setAlpha(0.75);

    // Shown after a wave is beaten, to keep the player moving right.
    this.goText = hud(
      this.add.text(viewWidth - 24, 250, 'GO →', { ...FONT, fontSize: '56px', fontStyle: 'bold', color: '#ffd60a' }),
    );
    this.goText.setOrigin(1, 0.5).setVisible(false);
    this.tweens.add({ targets: this.goText, alpha: 0.25, scale: 1.12, duration: 420, yoyo: true, repeat: -1 });

    this.overlayShade = this.add
      .rectangle(0, 0, viewWidth, viewHeight, 0x000000, 0.65)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(OVERLAY_DEPTH);
    this.overlayText = this.add
      .text(viewWidth / 2, viewHeight / 2, '', { ...FONT, fontSize: '30px', lineSpacing: 10 })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(OVERLAY_DEPTH + 1);
    this.hideOverlay();
  }

  private updateHud() {
    const player = this.player;
    const health = Math.max(player.health, 0);
    this.heartsText.setText('♥'.repeat(health) + '♡'.repeat(player.maxHealth - health));
    this.timerText.setText(formatTimer(BRAWLER.roundDurationMs - this.elapsedMs));
    this.scoreText.setText(`Skewer: ${this.skewerScore}`);

    if (player.specialCharged) {
      this.specialText.setText('SPECIAL READY: strike!').setColor('#ffc93c');
    } else {
      this.specialText.setText(`Parries: ${this.charge}/${BRAWLER.parriesForSpecial}`).setColor('#ffffff');
    }
  }

  private say(text: string) {
    this.tweens.killTweensOf(this.message);
    this.message.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.message, alpha: 0, delay: 500, duration: 250 });
  }

  private showOverlay(title: string, body: string) {
    this.overlayShade.setVisible(true);
    this.overlayText.setText(`${title}\n\n${body}`).setVisible(true);
  }

  private hideOverlay() {
    this.overlayShade.setVisible(false);
    this.overlayText.setVisible(false);
  }

  // -------------------------------------------------------------- run end

  // The run ends when the clock hits 0:00 or the player's health does.
  private finishRun(survived: boolean) {
    if (this.over) return;
    this.over = true;
    this.canRestartAt = this.time.now + 800; // ignore panic clicks
    this.updateHud();
    this.goText.setVisible(false);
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
    const sinceFrame = Phaser.Math.Clamp(performance.now() - this.frameStartedAt, 0, 50);
    return this.elapsedMs + sinceFrame;
  }
}
