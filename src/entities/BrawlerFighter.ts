import Phaser from 'phaser';
import { BRAWLER, FEEL, TEXT_RESOLUTION, WORLD_SCALE } from '../config';
import { BODY_H, BODY_W, FACE_Y } from '../art/IngredientArt';
import { PROP_LAYOUT, svgToLocal } from '../art/CharacterArt';
import { proceduralBodyKey } from '../art/overrides';
import { bodyArt as getBodyArt, fitIcon, propTexture } from '../art/textures';
import type { BodyArt } from '../art/textures';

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
  carriesSkewer?: boolean; // player only: the big trophy skewer on the shoulder
  ingredientId?: string;
  bodyTextureKey?: string;
  bodyArt?: BodyArt;
  worldScale?: number; // how much bigger than its 960x540 design it is drawn. Default: WORLD_SCALE
}

// Sword angle for each state, in degrees. 0 points forward, negative points up.
const SWORD_ANGLE: Record<BrawlerState, number> = {
  ready: -14,
  windup: -62,
  lunge: 0,
  recover: 0,
  parry: -76,
  cooldown: 32,
  stunned: 28,
  hurt: 18,
};

const WARNING_RED = 0xff3b30;
const PARRY_BLUE = 0x4fc3ff;
const STUN_YELLOW = 0xffd60a;
const SPECIAL_GOLD = 0xffc93c;
const SWORD_STEEL = 0xcfd3d8;
const SWORD_GUARD = 0xb8862b;
const SKEWER_WOOD = 0x9a6b3c;
const FACE_INK = 0x29221e;

// The shoulder skewer rests over the back, pointing up and behind. Chunks
// slide on along its length. All of this is in the flipping `visual` container.
const SHOULDER_X = -14;
const SHOULDER_Y = -44;
const SHOULDER_ANGLE = -118;
const SHOULDER_LENGTH = 138;
const CHUNK_START = 48;
const CHUNK_STEP = 9.5;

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
  private lastSpecialCharged: boolean | null = null;
  private lastBodyTint = -1;
  private lastAuraColour = -1;
  private lastHealth = -1;
  private readonly telegraphs: boolean;
  private readonly scene: Phaser.Scene;
  private readonly ingredientId: string;
  private readonly sprite: Phaser.GameObjects.Container;
  private readonly visual: Phaser.GameObjects.Container; // the parts that flip with facing
  private readonly pose: Phaser.GameObjects.Container;
  private readonly glow: Phaser.GameObjects.Arc;
  private readonly warningGlow: Phaser.GameObjects.Arc;
  private readonly aura: Phaser.GameObjects.Ellipse;
  private readonly warningMark: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Image;
  private readonly eyes: Phaser.GameObjects.Arc[];
  private readonly brows: Phaser.GameObjects.Rectangle[];
  private readonly lidPatches: Phaser.GameObjects.Ellipse[];
  private readonly squint: Phaser.GameObjects.Rectangle;
  private readonly mouth: Phaser.GameObjects.Ellipse | null;
  private readonly stunStars: Phaser.GameObjects.Text[];
  private readonly sword: Phaser.GameObjects.Container; // front hand: strikes and parries
  private readonly blade: Phaser.GameObjects.Rectangle;
  private readonly bladeGlow: Phaser.GameObjects.Rectangle;
  private readonly swordArt: Phaser.GameObjects.Image | null;
  private readonly shoulderSkewer: Phaser.GameObjects.Container | null = null; // player only: holds the trophies
  private readonly healthBar: Phaser.GameObjects.Rectangle | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, look: FighterLook, options: FighterOptions) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.facing = options.facing ?? 1;
    this.health = options.health;
    this.maxHealth = options.health;
    this.telegraphs = options.telegraphs ?? false;
    this.ingredientId = options.ingredientId ?? 'paneer';
    const bodyArt = options.bodyArt ?? (options.bodyTextureKey ? null : getBodyArt(scene, this.ingredientId));
    const worldScale = options.worldScale ?? WORLD_SCALE;
    // Text inside the fighter is scaled up with it, so it is drawn sharper to match.
    const textResolution = TEXT_RESOLUTION * worldScale;

    const shadow = scene.add.ellipse(0, 0, 96, 20, 0x000000, 0.35);
    this.glow = scene.add.circle(0, -54, 72, SPECIAL_GOLD, 0.28).setVisible(false);
    this.warningGlow = scene.add.circle(0, -54, 68, WARNING_RED, 0.3).setVisible(false);
    this.aura = scene.add
      .ellipse(0, -55, 102, 110, 0xffffff, 0)
      .setFillStyle(0xffffff, 0)
      .setStrokeStyle(3, WARNING_RED, 0.9)
      .setVisible(false);
    this.warningMark = scene.add
      .text(0, -126, '!', { fontFamily: 'sans-serif', fontSize: '40px', fontStyle: 'bold', color: '#ff3b30', resolution: textResolution })
      .setOrigin(0.5)
      .setStroke('#ffffff', 5)
      .setVisible(false);
    const art = bodyArt ?? {
      key: options.bodyTextureKey ?? proceduralBodyKey(this.ingredientId),
      width: BODY_W,
      height: BODY_H,
      originX: 0.5,
      originY: 1,
      bakedFace: null,
    };
    this.body = scene.add.image(0, 0, art.key).setOrigin(art.originX, art.originY).setDisplaySize(art.width, art.height);
    const faceY = FACE_Y[this.ingredientId] ?? FACE_Y.generic;
    const leftEye = art.bakedFace ? svgToLocal(art.bakedFace.leftEye) : { x: 11, y: faceY };
    const rightEye = art.bakedFace ? svgToLocal(art.bakedFace.rightEye) : { x: 23, y: faceY + 1 };
    this.eyes = art.bakedFace ? [] : [scene.add.circle(leftEye.x, leftEye.y, 3.5, FACE_INK), scene.add.circle(rightEye.x, rightEye.y, 3.5, FACE_INK)];
    this.lidPatches = art.bakedFace
      ? [
          scene.add.ellipse(leftEye.x, leftEye.y, 12, 13, art.bakedFace.eyeLidColour).setVisible(false),
          scene.add.ellipse(rightEye.x, rightEye.y, 12, 13, art.bakedFace.eyeLidColour).setVisible(false),
        ]
      : [];
    this.brows = [
      scene.add.rectangle(leftEye.x, leftEye.y - 8, 12, 3, FACE_INK).setAngle(-18).setVisible(false),
      scene.add.rectangle(rightEye.x, rightEye.y - 8, 12, 3, FACE_INK).setAngle(18).setVisible(false),
    ];
    const eyeMidX = (leftEye.x + rightEye.x) / 2;
    const eyeMidY = (leftEye.y + rightEye.y) / 2;
    this.squint = scene.add.rectangle(eyeMidX, eyeMidY, art.bakedFace ? 24 : 18, 3, FACE_INK).setVisible(false);
    this.mouth = art.bakedFace ? null : scene.add.ellipse(21, faceY + 12, 8, 4, FACE_INK);

    // Fencing sword: a hilt, a guard and a slim blade, held out front.
    const swordKey = propTexture(scene, 'fencing_sword');
    const grip = scene.add.rectangle(-8, 0, 16, 7, 0x5a3a22).setOrigin(0, 0.5).setVisible(!swordKey);
    const guard = scene.add.rectangle(8, 0, 6, 24, SWORD_GUARD).setVisible(!swordKey);
    this.bladeGlow = scene.add.rectangle(26, 0, 86, 10, SPECIAL_GOLD, 0.55).setOrigin(0, 0.5).setVisible(false);
    this.blade = scene.add.rectangle(11, 0, 104, 4, SWORD_STEEL).setOrigin(0, 0.5).setVisible(!swordKey);
    this.swordArt = swordKey
      ? scene.add
          .image(0, 0, swordKey)
          .setOrigin(PROP_LAYOUT.fencing_sword.originX, PROP_LAYOUT.fencing_sword.originY)
          .setDisplaySize(PROP_LAYOUT.fencing_sword.width, PROP_LAYOUT.fencing_sword.height)
      : null;
    this.sword = scene.add.container(29, -36, [grip, this.bladeGlow, this.blade, guard, ...(this.swordArt ? [this.swordArt] : [])]);

    const props: Phaser.GameObjects.GameObject[] = [this.glow, this.warningGlow, this.aura];
    if (options.carriesSkewer) {
      const skewerKey = propTexture(scene, 'shoulder_skewer');
      const rod = scene.add.rectangle(0, 0, SHOULDER_LENGTH, 5, SKEWER_WOOD).setOrigin(0, 0.5).setVisible(!skewerKey);
      const handle = scene.add.rectangle(0, 0, 18, 9, 0x5a3a22).setOrigin(0, 0.5).setVisible(!skewerKey);
      const tip = scene.add.rectangle(SHOULDER_LENGTH, 0, 8, 5, SWORD_STEEL).setOrigin(0, 0.5).setVisible(!skewerKey);
      const skewerArt = skewerKey
        ? scene.add
            .image(0, 0, skewerKey)
            .setOrigin(PROP_LAYOUT.shoulder_skewer.originX, PROP_LAYOUT.shoulder_skewer.originY)
            .setDisplaySize(PROP_LAYOUT.shoulder_skewer.width, PROP_LAYOUT.shoulder_skewer.height)
        : null;
      this.shoulderSkewer = scene.add.container(SHOULDER_X, SHOULDER_Y, [rod, handle, tip, ...(skewerArt ? [skewerArt] : [])]);
      this.shoulderSkewer.setAngle(SHOULDER_ANGLE);
      props.push(this.shoulderSkewer); // behind the body, so it reads as carried on the back
    }
    this.pose = scene.add.container(0, 0, [this.body, ...this.eyes, ...this.lidPatches, ...this.brows, this.squint, ...(this.mouth ? [this.mouth] : []), this.sword]);
    props.push(this.pose);
    this.stunStars = [
      scene.add.text(0, -112, '✦', { fontFamily: 'sans-serif', fontSize: '22px', color: '#ffe46b', resolution: textResolution }).setOrigin(0.5).setVisible(false),
      scene.add.text(0, -112, '✦', { fontFamily: 'sans-serif', fontSize: '18px', color: '#fff3a0', resolution: textResolution }).setOrigin(0.5).setVisible(false),
    ];
    props.push(...this.stunStars);
    this.visual = scene.add.container(0, 0, props);

    const parts: Phaser.GameObjects.GameObject[] = [shadow, this.visual, this.warningMark];
    if (options.showHealthBar) {
      const back = scene.add.rectangle(0, -108, 54, 8, 0x000000, 0.6);
      this.healthBar = scene.add.rectangle(-25, -108, 50, 4, 0x7ee081).setOrigin(0, 0.5);
      parts.push(back, this.healthBar);
    }

    // A container moves all of its parts together.
    this.sprite = scene.add.container(x, y, parts).setScale(look.scale * worldScale);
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

  // Threads a mini ingredient onto the shoulder skewer. Only the first few are
  // drawn; skewerCount keeps the real total. The new chunk pops on and the
  // whole skewer gives a small bounce.
  addToSkewer(textureKey: string) {
    const skewer = this.shoulderSkewer;
    if (skewer && this.skewerCount < BRAWLER.skewerVisualCap) {
      const chunk = this.scene.add
        .image(CHUNK_START + this.skewerCount * CHUNK_STEP, 0, textureKey)
        .setAngle((this.skewerCount % 3 - 1) * 9);
      fitIcon(chunk, 18);
      const fullX = chunk.scaleX;
      const fullY = chunk.scaleY;
      chunk.setScale(0);
      skewer.add(chunk);
      this.scene.tweens.add({
        targets: chunk,
        scaleX: fullX,
        scaleY: fullY,
        duration: FEEL.skewerPop.ms,
        ease: 'Back.easeOut',
        easeParams: [FEEL.skewerPop.overshoot],
      });
    }
    if (skewer) {
      this.scene.tweens.killTweensOf(skewer);
      skewer.setAngle(SHOULDER_ANGLE);
      this.scene.tweens.add({
        targets: skewer,
        angle: SHOULDER_ANGLE - FEEL.skewerPop.bounceDeg,
        duration: FEEL.skewerPop.bounceMs,
        yoyo: true,
        ease: 'Sine.easeOut',
      });
    }
    this.skewerCount += 1;
  }

  // Where floating text should appear: just above the head, in world space.
  get headY(): number {
    return this.y + FEEL.floatText.headY * this.sprite.scaleY;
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

    // How far the sword is pushed forward: 0 = not at all, 1 = fully.
    let thrust = 0;
    if (state === 'lunge' && this.duration > 0) thrust = 1 - Math.max(this.timeLeft, 0) / this.duration;
    if (state === 'recover') thrust = 1;
    this.sword.setPosition(29 + 40 * thrust, -36);
    this.sword.setAngle(SWORD_ANGLE[state]);
    if (this.specialCharged !== this.lastSpecialCharged) {
      this.lastSpecialCharged = this.specialCharged;
      this.blade.setFillStyle(this.specialCharged ? SPECIAL_GOLD : SWORD_STEEL);
      this.bladeGlow.setVisible(this.specialCharged);
      this.glow.setVisible(this.specialCharged);
      if (this.swordArt) {
        if (this.specialCharged) this.swordArt.setTint(SPECIAL_GOLD);
        else this.swordArt.clearTint();
      }
    }
    if (this.specialCharged) {
      this.bladeGlow.setAlpha(0.35 + 0.2 * Math.sin(clockMs / 90));
      this.glow.setAlpha(0.3 + 0.2 * Math.sin(clockMs / 120));
    }

    const idle = state === 'ready';
    const stunned = state === 'stunned';
    this.pose.y = idle ? Math.sin(clockMs / 180) * 2 : 0;
    this.pose.angle = state === 'windup' ? -7 : state === 'lunge' ? -4 : state === 'hurt' ? 8 : stunned ? Math.sin(clockMs / 55) * 7 : 0;
    this.pose.scaleX = 1 + thrust * 0.1;
    this.pose.scaleY = 1 - thrust * 0.08;

    // The telegraph: an enemy winding up flashes red. This is the cue to parry.
    // The red halo and the "!" keep it readable on ingredients that are red already.
    const warning = this.telegraphs && state === 'windup';
    const flashOn = warning && Math.floor(clockMs / 90) % 2 === 0;
    const bodyTint = this.hitFlashMs > 0 ? 1 : flashOn ? 2 : 0;
    if (bodyTint !== this.lastBodyTint) {
      this.lastBodyTint = bodyTint;
      if (bodyTint === 0) this.body.clearTint();
      else this.body.setTint(bodyTint === 1 ? 0xffffff : WARNING_RED).setTintMode(Phaser.TintModes.FILL);
    }
    this.warningGlow.setVisible(warning);
    if (warning) this.warningGlow.setAlpha(flashOn ? 0.55 : 0.25);
    this.warningMark.setVisible(warning);

    const auraColour = warning || (this.telegraphs && state === 'lunge') ? WARNING_RED : state === 'parry' ? PARRY_BLUE : STUN_YELLOW;
    const showAura = warning || (this.telegraphs && state === 'lunge') || state === 'parry' || stunned;
    this.aura.setVisible(showAura);
    if (showAura && auraColour !== this.lastAuraColour) {
      this.lastAuraColour = auraColour;
      this.aura.setStrokeStyle(3, auraColour, 0.9);
    }
    for (const eye of this.eyes) eye.setVisible(state !== 'hurt');
    for (const patch of this.lidPatches) patch.setVisible(state === 'hurt');
    for (const brow of this.brows) brow.setVisible(warning || state === 'lunge');
    this.squint.setVisible(state === 'hurt');
    for (let i = 0; i < this.stunStars.length; i++) {
      const star = this.stunStars[i];
      star.setVisible(stunned);
      if (stunned) {
        const phase = clockMs / (i === 0 ? 150 : 190) + i * Math.PI;
        star.setPosition(Math.cos(phase) * 19, -104 + Math.sin(phase) * 6).setAngle(phase * 30);
      }
    }

    if (this.healthBar && this.health !== this.lastHealth) {
      this.lastHealth = this.health;
      this.healthBar.scaleX = Phaser.Math.Clamp(this.health / this.maxHealth, 0, 1);
    }
  }
}
