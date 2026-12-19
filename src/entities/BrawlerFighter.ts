import Phaser from 'phaser';
import { BRAWLER } from '../config';

// A fighter is always in exactly ONE of these states (a "state machine").
export type BrawlerState =
  | 'ready' // on guard, free to walk
  | 'windup' // about to attack. For enemies this is the red-flash warning
  | 'lunge' // thrusting forward (enemy attack, or the player's special)
  | 'recover' // just attacked
  | 'parry' // player only: parry is active
  | 'cooldown' // player only: parry missed
  | 'stunned' // enemy only: got parried
  | 'hurt'; // flinching after being hit

export interface FighterLook {
  colour: number;
  accent: number;
  scale: number;
}

export interface FighterOptions {
  health: number;
  facing?: 1 | -1;
  telegraphs?: boolean; // enemies flash red while winding up
  showHealthBar?: boolean;
}

// Skewer angle for each state, in degrees. 0 points forward, negative points up.
const SKEWER_ANGLE: Record<BrawlerState, number> = {
  ready: -25,
  windup: -70,
  lunge: 0,
  recover: 0,
  parry: -80,
  cooldown: 35,
  stunned: 30,
  hurt: 20,
};

const WARNING_RED = 0xff3b30;
const PARRY_BLUE = 0x4fc3ff;
const STUN_YELLOW = 0xffd60a;
const SPECIAL_GOLD = 0xffc93c;
const SKEWER_STEEL = 0xcfd3d8;

// One character on the 2.5D street. (x, y) is the point between its feet;
// y is also its depth, so fighters lower on the screen are drawn in front.
export class BrawlerFighter {
  state: BrawlerState = 'ready';
  timeLeft = 0; // time remaining in this state; 0 means "stay here"
  x: number;
  y: number;
  facing: 1 | -1; // 1 looks right, -1 looks left
  health: number;
  readonly maxHealth: number;
  invulnerableMs = 0; // while above 0, hits don't land
  specialCharged = false; // player only: glows when the Skewer Lunge is ready
  skewerCount = 0; // ingredients threaded on the skewer

  private duration = 0;
  private clockMs = 0; // drives the flashing and pulsing
  private hitFlashMs = 0;
  private readonly look: FighterLook;
  private readonly telegraphs: boolean;
  private readonly scene: Phaser.Scene;
  private readonly sprite: Phaser.GameObjects.Container;
  private readonly visual: Phaser.GameObjects.Container; // the parts that flip with facing
  private readonly glow: Phaser.GameObjects.Arc;
  private readonly warningGlow: Phaser.GameObjects.Arc;
  private readonly warningMark: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly skewer: Phaser.GameObjects.Container;
  private readonly stick: Phaser.GameObjects.Rectangle;
  private readonly healthBar: Phaser.GameObjects.Rectangle | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, look: FighterLook, options: FighterOptions) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.look = look;
    this.facing = options.facing ?? 1;
    this.health = options.health;
    this.maxHealth = options.health;
    this.telegraphs = options.telegraphs ?? false;

    // Plain shapes for now; the real ingredient art arrives in a later phase.
    const shadow = scene.add.ellipse(0, 0, 84, 18, 0x000000, 0.35);
    this.glow = scene.add.circle(0, -45, 68, SPECIAL_GOLD, 0.3).setVisible(false);
    this.warningGlow = scene.add.circle(0, -45, 66, WARNING_RED, 0.4).setVisible(false);
    this.warningMark = scene.add
      .text(0, -128, '!', { fontFamily: 'sans-serif', fontSize: '40px', fontStyle: 'bold', color: '#ff3b30' })
      .setOrigin(0.5)
      .setStroke('#ffffff', 5)
      .setVisible(false);
    this.body = scene.add.rectangle(0, 0, 70, 90, look.colour).setOrigin(0.5, 1).setRounded(14);
    const band = scene.add.rectangle(0, -26, 70, 12, look.accent);
    const eye = scene.add.circle(16, -62, 6, 0x222222);
    this.stick = scene.add.rectangle(0, 0, 130, 6, SKEWER_STEEL).setOrigin(0, 0.5);
    this.skewer = scene.add.container(22, -42, [this.stick]);
    this.visual = scene.add.container(0, 0, [this.glow, this.warningGlow, this.body, band, eye, this.skewer]);

    const parts: Phaser.GameObjects.GameObject[] = [shadow, this.visual, this.warningMark];
    if (options.showHealthBar) {
      const back = scene.add.rectangle(0, -108, 54, 8, 0x000000, 0.6);
      this.healthBar = scene.add.rectangle(-25, -108, 50, 4, 0x7ee081).setOrigin(0, 0.5);
      parts.push(back, this.healthBar);
    }

    // A container moves all of its parts together.
    this.sprite = scene.add.container(x, y, parts).setScale(look.scale);
    this.draw();
  }

  setState(state: BrawlerState, durationMs = 0) {
    this.state = state;
    this.timeLeft = durationMs;
    this.duration = durationMs;
    this.draw();
  }

  // For fighters whose timing is run elsewhere (enemies, by their EnemyBrain):
  // just display the given state.
  show(state: BrawlerState, timeLeft: number, duration: number) {
    this.state = state;
    this.timeLeft = timeLeft;
    this.duration = duration;
  }

  // Call once per frame. Returns true on the frame the current state ends.
  tick(deltaMs: number): boolean {
    let finished = false;
    if (this.timeLeft > 0) {
      this.timeLeft -= deltaMs;
      finished = this.timeLeft <= 0;
    }

    this.animate(deltaMs);
    return finished;
  }

  // Advances the flashing and blinking, then redraws.
  animate(deltaMs: number) {
    this.clockMs += deltaMs;
    this.invulnerableMs = Math.max(0, this.invulnerableMs - deltaMs);
    this.hitFlashMs = Math.max(0, this.hitFlashMs - deltaMs);
    this.draw();
  }

  // A brief white flash to show a hit landed.
  flashHit() {
    this.hitFlashMs = 90;
  }

  // Threads a mini ingredient onto the skewer. Only the first few are drawn;
  // skewerCount keeps the real total.
  addToSkewer(colour: number) {
    if (this.skewerCount < BRAWLER.skewerVisualCap) {
      const chunk = this.scene.add.rectangle(36 + this.skewerCount * 15, 0, 13, 16, colour).setRounded(4);
      chunk.setStrokeStyle(1, 0x000000, 0.4);
      this.skewer.add(chunk);
    }
    this.skewerCount += 1;
  }

  // Tips over and fades out, then removes itself from the scene.
  playDeath(durationMs: number) {
    this.sprite.setDepth(this.y);
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      angle: 80 * this.facing,
      y: this.y + 10,
      duration: durationMs,
      onComplete: () => this.destroy(),
    });
  }

  destroy() {
    this.sprite.destroy();
  }

  // Makes the shapes match the fighter's position and state.
  private draw() {
    const { state, clockMs } = this;

    // Depth sorting: whoever stands lower on the screen is drawn in front.
    this.sprite.setPosition(this.x, this.y).setDepth(this.y);
    this.visual.scaleX = this.facing;

    // Blink while invulnerable; fade while the parry is on cooldown.
    const blinking = this.invulnerableMs > 0 && Math.floor(clockMs / 80) % 2 === 0;
    this.sprite.alpha = blinking ? 0.35 : state === 'cooldown' ? 0.6 : 1;

    // How far the skewer is pushed forward: 0 = not at all, 1 = fully.
    let thrust = 0;
    if (state === 'lunge' && this.duration > 0) thrust = 1 - Math.max(this.timeLeft, 0) / this.duration;
    if (state === 'recover') thrust = 1;
    this.skewer.setPosition(22 + 40 * thrust, -42);
    this.skewer.setAngle(SKEWER_ANGLE[state]);
    this.stick.setFillStyle(this.specialCharged ? SPECIAL_GOLD : SKEWER_STEEL);

    // The telegraph: an enemy winding up flashes red. This is the cue to parry.
    // The red halo and the "!" keep it readable on ingredients that are red already.
    const warning = this.telegraphs && state === 'windup';
    const flashOn = warning && Math.floor(clockMs / 90) % 2 === 0;
    if (this.hitFlashMs > 0) this.body.setFillStyle(0xffffff);
    else this.body.setFillStyle(flashOn ? WARNING_RED : this.look.colour);
    this.warningGlow.setVisible(warning).setAlpha(flashOn ? 0.55 : 0.25);
    this.warningMark.setVisible(warning);

    // Coloured outlines tell the player what is happening.
    if (warning || (this.telegraphs && state === 'lunge')) this.body.setStrokeStyle(6, WARNING_RED);
    else if (state === 'parry') this.body.setStrokeStyle(6, PARRY_BLUE);
    else if (state === 'stunned') this.body.setStrokeStyle(6, STUN_YELLOW);
    else this.body.setStrokeStyle();

    this.glow.setVisible(this.specialCharged);
    if (this.specialCharged) this.glow.setAlpha(0.3 + 0.2 * Math.sin(clockMs / 120));

    if (this.healthBar) this.healthBar.scaleX = Phaser.Math.Clamp(this.health / this.maxHealth, 0, 1);
  }
}
