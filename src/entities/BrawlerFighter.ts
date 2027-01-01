import Phaser from 'phaser';
import { BRAWLER, FEEL, TEXT_RESOLUTION, WORLD_SCALE } from '../config';
import { BODY_H, BODY_W, FACE_Y } from '../art/IngredientArt';
import { ENEMY_RIG, PROP_LAYOUT, svgToLocal, WARRIOR_RIG } from '../art/CharacterArt';
import { proceduralBodyKey } from '../art/overrides';
import { bodyArt as getBodyArt, fitIcon, propTexture } from '../art/textures';
import type { BodyArt } from '../art/textures';
import { advanceWalkCycle, computeWalkPose, createWalkState, type WalkState } from '../combat/locomotion';

// A fighter is always in exactly ONE of these states (a "state machine").
export type BrawlerState =
  | 'ready' // on guard, free to walk
  | 'windup' // about to attack. For enemies this is the red-flash warning
  | 'lunge' // dashing slash (enemy attack, or the player's katana special)
  | 'recover' // slash follow-through
  | 'parry' // player only: katana guard deflect is active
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
  carriesSkewer?: boolean; // player only: the big trophy skewer strapped across the camping pack
  isWarrior?: boolean; // human camper articulated rig & bright forged katana
  ingredientId?: string;
  bodyTextureKey?: string;
  bodyArt?: BodyArt;
  worldScale?: number; // how much bigger than its 960x540 design it is drawn. Default: WORLD_SCALE
  onStep?: (x: number, y: number, facing: 1 | -1) => void; // fires on footstep contact
}

// Enemy katana angle per state (degrees, 0 = forward, negative = raised up).
const ENEMY_KATANA_ANGLE: Record<BrawlerState, number> = {
  ready: -18,
  windup: -96,
  lunge: 14,
  recover: 26,
  parry: -72,
  cooldown: 34,
  stunned: 32,
  hurt: 20,
};

// Warrior articulated shoulder-arm + wrist angles per state (degrees).
const WARRIOR_ARM_ANGLE: Record<BrawlerState, number> = {
  ready: 6,
  windup: -68,
  lunge: 18,
  recover: 34,
  parry: -30,
  cooldown: 22,
  stunned: 24,
  hurt: -18,
};

const WARRIOR_WRIST_ANGLE: Record<BrawlerState, number> = {
  ready: -30,
  windup: -44,
  lunge: -6,
  recover: 8,
  parry: -48,
  cooldown: 18,
  stunned: 14,
  hurt: 36,
};

const WARNING_RED = 0xff3b30;
const PARRY_CYAN = 0x38bdf8;
const STUN_YELLOW = 0xfbbf24;
const SPECIAL_GOLD = 0xf97316;
const BLADE_STEEL = 0xd8e3f0;
const TSUBA_GOLD = 0xd49b3c;
const SKEWER_WOOD = 0x5c3a25;
const FACE_INK = 0x11151f;

// One character on the 2.5D jungle trail. (x, y) is the point between its feet;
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
  specialCharged = false; // player only: glows when the Katana Slash special is ready
  skewerCount = 0; // ingredients threaded on the skewer

  private duration = 0;
  private clockMs = 0; // drives flashing, idle breathing, and pulsing
  private hitFlashMs = 0;
  private prevX: number;
  private prevY: number;
  private walk: WalkState = createWalkState();
  private lastSpecialCharged: boolean | null = null;
  private lastBodyTint = -1;
  private lastAuraColour = -1;
  private lastHealth = -1;
  private readonly telegraphs: boolean;
  private readonly isWarrior: boolean;
  private readonly onStep?: (x: number, y: number, facing: 1 | -1) => void;
  private readonly scene: Phaser.Scene;
  private readonly ingredientId: string;
  private readonly sprite: Phaser.GameObjects.Container;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly visual: Phaser.GameObjects.Container; // the parts that flip with facing
  private readonly pose: Phaser.GameObjects.Container;
  private readonly backLeg: Phaser.GameObjects.Container | null = null;
  private readonly frontLeg: Phaser.GameObjects.Container | null = null;
  private readonly backFoot: Phaser.GameObjects.Ellipse | null = null;
  private readonly frontFoot: Phaser.GameObjects.Ellipse | null = null;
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
  private readonly swordArm: Phaser.GameObjects.Container | null = null; // warrior only: pivoted at front shoulder
  private readonly sword: Phaser.GameObjects.Container; // front hand: katana strikes and parries
  private readonly blade: Phaser.GameObjects.Rectangle;
  private readonly bladeGlow: Phaser.GameObjects.Rectangle;
  private readonly swordArt: Phaser.GameObjects.Image | null;
  private readonly slashArc: Phaser.GameObjects.Graphics;
  private readonly specialArc: Phaser.GameObjects.Graphics;
  private readonly parryArc: Phaser.GameObjects.Graphics;
  private readonly shoulderSkewer: Phaser.GameObjects.Container | null = null; // player only: strapped across the backpack
  private readonly healthBar: Phaser.GameObjects.Rectangle | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, look: FighterLook, options: FighterOptions) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.facing = options.facing ?? 1;
    this.health = options.health;
    this.maxHealth = options.health;
    this.telegraphs = options.telegraphs ?? false;
    this.isWarrior = options.isWarrior ?? Boolean(options.carriesSkewer);
    this.onStep = options.onStep;
    this.ingredientId = options.ingredientId ?? 'paneer';
    const bodyArt = options.bodyArt ?? (options.bodyTextureKey ? null : getBodyArt(scene, this.ingredientId));
    const worldScale = options.worldScale ?? WORLD_SCALE;
    const textResolution = Math.max(TEXT_RESOLUTION, Math.ceil(TEXT_RESOLUTION * worldScale));

    this.shadow = scene.add.ellipse(0, 0, 92, 20, 0x000000, 0.52);
    this.glow = scene.add.circle(0, -54, 72, SPECIAL_GOLD, 0.28).setVisible(false);
    this.warningGlow = scene.add.circle(0, -54, 68, WARNING_RED, 0.34).setVisible(false);
    this.aura = scene.add
      .ellipse(0, -55, 102, 112, 0xffffff, 0)
      .setFillStyle(0xffffff, 0)
      .setStrokeStyle(3, WARNING_RED, 0.92)
      .setVisible(false);
    this.warningMark = scene.add
      .text(0, -128, '!', { fontFamily: 'sans-serif', fontSize: '42px', fontStyle: 'bold', color: '#ff3b30', resolution: textResolution })
      .setOrigin(0.5)
      .setStroke('#0b0f18', 6)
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

    // Crop static legs/feet from bundled SVG sprites so articulated legs & feet stride cleanly.
    const hasSvgBody = art.bakedFace !== null && this.body.frame.cutHeight > 0;
    if (this.isWarrior && hasSvgBody) {
      this.body.setCrop(0, 0, this.body.frame.cutWidth, Math.round(this.body.frame.cutHeight * WARRIOR_RIG.bodyCropRatio));
      this.backLeg = this.buildWarriorLeg(this.ingredientId, true);
      this.frontLeg = this.buildWarriorLeg(this.ingredientId, false);
    } else if (!this.isWarrior && hasSvgBody) {
      this.body.setCrop(0, 0, this.body.frame.cutWidth, Math.round(this.body.frame.cutHeight * ENEMY_RIG.bodyCropRatio));
      this.backFoot = scene.add.ellipse(ENEMY_RIG.backFootX, -3.5, 16, 8, 0x160e12).setStrokeStyle(2, 0x090608);
      this.frontFoot = scene.add.ellipse(ENEMY_RIG.frontFootX, -3.5, 16, 8, 0x1a1115).setStrokeStyle(2, 0x090608);
    }

    const faceY = FACE_Y[this.ingredientId] ?? FACE_Y.generic;
    const leftEye = art.bakedFace ? svgToLocal(art.bakedFace.leftEye) : { x: 11, y: faceY };
    const rightEye = art.bakedFace ? svgToLocal(art.bakedFace.rightEye) : { x: 23, y: faceY + 1 };
    this.eyes = art.bakedFace ? [] : [scene.add.circle(leftEye.x, leftEye.y, 3.5, FACE_INK), scene.add.circle(rightEye.x, rightEye.y, 3.5, FACE_INK)];
    this.lidPatches = art.bakedFace
      ? [
          scene.add.ellipse(leftEye.x, leftEye.y, 11, 9, art.bakedFace.eyeLidColour).setVisible(false),
          scene.add.ellipse(rightEye.x, rightEye.y, 11, 9, art.bakedFace.eyeLidColour).setVisible(false),
        ]
      : [];
    this.brows = art.bakedFace
      ? []
      : [
          scene.add.rectangle(leftEye.x, leftEye.y - 7, 11, 2.8, FACE_INK).setAngle(-18).setVisible(false),
          scene.add.rectangle(rightEye.x, rightEye.y - 7, 11, 2.8, FACE_INK).setAngle(18).setVisible(false),
        ];
    const eyeMidX = (leftEye.x + rightEye.x) / 2;
    const eyeMidY = (leftEye.y + rightEye.y) / 2;
    this.squint = scene.add.rectangle(eyeMidX, eyeMidY, art.bakedFace ? 22 : 18, 2.8, FACE_INK).setVisible(false);
    this.mouth = art.bakedFace ? null : scene.add.ellipse(21, faceY + 12, 8, 4, FACE_INK);

    // Forged Katana + gripping hand.
    const katanaKey = propTexture(scene, 'katana');
    const grip = scene.add.rectangle(-16, 0, 22, 6, 0x201518).setOrigin(0, 0.5).setVisible(!katanaKey);
    const guard = scene.add.rectangle(6, 0, 5, 22, TSUBA_GOLD).setVisible(!katanaKey);
    this.bladeGlow = scene.add.rectangle(10, -2, 100, 11, SPECIAL_GOLD, 0.55).setOrigin(0, 0.5).setVisible(false);
    this.blade = scene.add.rectangle(9, 0, 106, 4.5, BLADE_STEEL).setOrigin(0, 0.5).setVisible(!katanaKey);
    this.swordArt = katanaKey
      ? scene.add
          .image(0, 0, katanaKey)
          .setOrigin(PROP_LAYOUT.katana.originX, PROP_LAYOUT.katana.originY)
          .setDisplaySize(PROP_LAYOUT.katana.width, PROP_LAYOUT.katana.height)
      : null;
    if (this.swordArt && !this.isWarrior) this.swordArt.setTint(0xd49a9a);

    if (this.isWarrior) {
      this.sword = scene.add.container(WARRIOR_RIG.handLocalX, WARRIOR_RIG.handLocalY, [
        grip,
        this.bladeGlow,
        this.blade,
        guard,
        ...(this.swordArt ? [this.swordArt] : []),
      ]);
      this.swordArm = this.buildWarriorSwordArm(this.ingredientId, this.sword);
    } else {
      // Menacing clawed monster grip drawn OVER the katana hilt so enemies visibly hold their blades.
      const monsterClaw = this.buildEnemyClawGrip();
      this.sword = scene.add.container(ENEMY_RIG.handX, ENEMY_RIG.handY, [
        grip,
        this.bladeGlow,
        this.blade,
        guard,
        ...(this.swordArt ? [this.swordArt] : []),
        monsterClaw,
      ]);
    }

    // Pre-created crescent katana slash & parry deflect arcs (zero per-frame allocation).
    const arcX = this.isWarrior ? WARRIOR_RIG.shoulderX + 26 : ENEMY_RIG.handX + 16;
    const arcY = this.isWarrior ? WARRIOR_RIG.shoulderY + 10 : ENEMY_RIG.handY - 4;
    this.slashArc = scene.add.graphics().setVisible(false);
    this.slashArc.lineStyle(6.5, 0xe2f1ff, 0.88);
    this.slashArc.beginPath().arc(arcX, arcY, 88, Phaser.Math.DegToRad(-68), Phaser.Math.DegToRad(38), false).strokePath();
    this.slashArc.lineStyle(2.5, 0xffffff, 0.96);
    this.slashArc.beginPath().arc(arcX + 2, arcY, 84, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(32), false).strokePath();

    this.specialArc = scene.add.graphics().setVisible(false);
    this.specialArc.lineStyle(12, 0xf97316, 0.74);
    this.specialArc.beginPath().arc(arcX + 10, arcY, 110, Phaser.Math.DegToRad(-74), Phaser.Math.DegToRad(46), false).strokePath();
    this.specialArc.lineStyle(5, 0xfef08a, 0.96);
    this.specialArc.beginPath().arc(arcX + 14, arcY, 104, Phaser.Math.DegToRad(-66), Phaser.Math.DegToRad(40), false).strokePath();

    this.parryArc = scene.add.graphics().setVisible(false);
    this.parryArc.lineStyle(7, PARRY_CYAN, 0.55);
    this.parryArc.beginPath().arc(arcX + 4, arcY - 2, 62, Phaser.Math.DegToRad(-88), Phaser.Math.DegToRad(14), false).strokePath();
    this.parryArc.lineStyle(2.5, 0xe0f2fe, 0.95);
    this.parryArc.beginPath().arc(arcX + 5, arcY - 2, 58, Phaser.Math.DegToRad(-80), Phaser.Math.DegToRad(8), false).strokePath();

    // Build torso/pose container; shoulderSkewer lives INSIDE pose (right behind body/pack) so it walks & leans naturally!
    const poseParts: Phaser.GameObjects.GameObject[] = [];
    if (options.carriesSkewer) {
      const skewerKey = propTexture(scene, 'shoulder_skewer');
      const rod = scene.add.rectangle(0, 0, PROP_LAYOUT.shoulder_skewer.width, 5, SKEWER_WOOD).setOrigin(0, 0.5).setVisible(!skewerKey);
      const handle = scene.add.rectangle(0, 0, 18, 9, 0x3b2518).setOrigin(0, 0.5).setVisible(!skewerKey);
      const tip = scene.add.rectangle(PROP_LAYOUT.shoulder_skewer.width, 0, 8, 5, BLADE_STEEL).setOrigin(0, 0.5).setVisible(!skewerKey);
      const skewerArt = skewerKey
        ? scene.add
            .image(0, 0, skewerKey)
            .setOrigin(PROP_LAYOUT.shoulder_skewer.originX, PROP_LAYOUT.shoulder_skewer.originY)
            .setDisplaySize(PROP_LAYOUT.shoulder_skewer.width, PROP_LAYOUT.shoulder_skewer.height)
        : null;
      // Dark leather pack-strap clasp binding the skewer across the backpack.
      const strap = scene.add.rectangle(18, 0, 7, 15, 0x1b1715).setStrokeStyle(1.4, 0xd9a156);
      this.shoulderSkewer = scene.add.container(WARRIOR_RIG.skewerX, WARRIOR_RIG.skewerY, [
        rod,
        handle,
        tip,
        ...(skewerArt ? [skewerArt] : []),
        strap,
      ]);
      this.shoulderSkewer.setAngle(WARRIOR_RIG.skewerAngle);
      poseParts.push(this.shoulderSkewer);
    }

    poseParts.push(
      this.body,
      ...this.eyes,
      ...this.lidPatches,
      ...this.brows,
      this.squint,
      ...(this.mouth ? [this.mouth] : []),
      this.swordArm ?? this.sword,
      this.parryArc,
      this.slashArc,
      this.specialArc,
    );
    this.pose = scene.add.container(0, 0, poseParts);

    const props: Phaser.GameObjects.GameObject[] = [this.glow, this.warningGlow, this.aura];
    if (this.backLeg && this.frontLeg) props.push(this.backLeg, this.frontLeg);
    if (this.backFoot && this.frontFoot) props.push(this.backFoot, this.frontFoot);
    props.push(this.pose);

    this.stunStars = [
      scene.add.text(0, -112, '✦', { fontFamily: 'sans-serif', fontSize: '22px', color: '#fde047', resolution: textResolution }).setOrigin(0.5).setVisible(false),
      scene.add.text(0, -112, '✦', { fontFamily: 'sans-serif', fontSize: '18px', color: '#fed7aa', resolution: textResolution }).setOrigin(0.5).setVisible(false),
    ];
    props.push(...this.stunStars);
    this.visual = scene.add.container(0, 0, props);

    const parts: Phaser.GameObjects.GameObject[] = [this.shadow, this.visual, this.warningMark];
    if (options.showHealthBar) {
      const back = scene.add.rectangle(0, -110, 56, 8, 0x090d14, 0.85).setStrokeStyle(1, 0x334155, 0.9);
      this.healthBar = scene.add.rectangle(-26, -110, 52, 4, 0xef4444).setOrigin(0, 0.5);
      parts.push(back, this.healthBar);
    }

    this.sprite = scene.add.container(x, y, parts).setScale(look.scale * worldScale);
    this.draw();
  }

  private buildWarriorLeg(warriorId: string, isBack: boolean): Phaser.GameObjects.Container {
    const g = this.scene.add.graphics();
    const isFemale = warriorId === 'female';
    const pantCol = isBack ? (isFemale ? 0x1b212b : 0x1f2630) : isFemale ? 0x2b3340 : 0x313946;
    const kneeCol = isBack ? 0x141820 : isFemale ? 0x3a4557 : 0x232a35;
    const bootCol = isBack ? 0x2c1d16 : isFemale ? 0x443026 : 0x4e3528;
    const laceCol = isFemale ? 0xe09d62 : 0xc8925a;

    // Trekking cargo pant leg extending down from hip (0, 0) to ankle (y = 26).
    g.fillStyle(pantCol, 1).fillRoundedRect(-5.5, -2, 11.5, 27, 4);
    g.lineStyle(2.1, 0x0b0e14, 1).strokeRoundedRect(-5.5, -2, 11.5, 27, 4);
    // Knee reinforcement patch.
    g.fillStyle(kneeCol, 1).fillRoundedRect(-4, 7, 8.5, 6.5, 1.5);
    g.lineStyle(1.3, 0x0b0e14, 1).strokeRoundedRect(-4, 7, 8.5, 6.5, 1.5);
    // Rugged hiking boot & rounded toe facing forward (+x) resting right at y = 35.
    g.fillStyle(bootCol, 1).fillRoundedRect(-6, 22, 14.5, 10.5, 3.5);
    g.lineStyle(2.1, 0x0b0e14, 1).strokeRoundedRect(-6, 22, 14.5, 10.5, 3.5);
    // Boot lace glint.
    g.lineStyle(1.6, laceCol, 1).lineBetween(-1.5, 25.5, 4.5, 25.5);
    // Dark lugged boot sole touching ground at y = 35.
    g.fillStyle(0x14100f, 1).fillRoundedRect(-6.5, 31, 16, 4.5, 2);
    g.lineStyle(1.6, 0x0b0e14, 1).strokeRoundedRect(-6.5, 31, 16, 4.5, 2);

    return this.scene.add.container(isBack ? WARRIOR_RIG.backHipX : WARRIOR_RIG.frontHipX, WARRIOR_RIG.hipY, [g]);
  }

  private buildWarriorSwordArm(warriorId: string, sword: Phaser.GameObjects.Container): Phaser.GameObjects.Container {
    const isFemale = warriorId === 'female';
    const sleeveCol = isFemale ? 0x2c3a32 : 0x3b4f3e;
    const sleeveHi = isFemale ? 0x3d5146 : 0x4f6853;
    const accentCol = isFemale ? 0xe85d38 : 0xe87a3e;

    // Behind-katana sleeve & forearm going from shoulder (0,0) through elbow (4,11) to wrist (16,13).
    const sleeve = this.scene.add.graphics();
    sleeve.fillStyle(sleeveCol, 1);
    sleeve.beginPath();
    sleeve.moveTo(-4, -3);
    sleeve.lineTo(5, -4);
    sleeve.lineTo(10, 8);
    sleeve.lineTo(18, 9);
    sleeve.lineTo(18, 17);
    sleeve.lineTo(4, 16);
    sleeve.lineTo(-4, 6);
    sleeve.closePath();
    sleeve.fillPath();
    sleeve.lineStyle(2.1, 0x0b0e14, 1).strokePath();
    // Subtle rolled cuff & campfire rim edge on forearm.
    sleeve.lineStyle(1.4, sleeveHi, 0.85).lineBetween(4, 10, 14, 11);
    sleeve.fillStyle(0x1f2530, 1).fillRoundedRect(12, 8.5, 5, 8.5, 2);
    sleeve.lineStyle(1.4, 0x0b0e14, 1).strokeRoundedRect(12, 8.5, 5, 8.5, 2);

    // Foreground gloved fist + curled fingers drawn OVER the katana tsuka hilt so the warrior clearly grips it!
    const fist = this.scene.add.graphics();
    fist.setPosition(WARRIOR_RIG.handLocalX, WARRIOR_RIG.handLocalY);
    // Palm & glove base.
    fist.fillStyle(0x232934, 1).fillRoundedRect(-5.5, -5, 11, 10, 3.8);
    fist.lineStyle(2, 0x0b0e14, 1).strokeRoundedRect(-5.5, -5, 11, 10, 3.8);
    // Three curled fingers gripping across the wrapped tsuka hilt.
    fist.fillStyle(0x2f3745, 1);
    fist.fillRoundedRect(-3.8, -3.6, 2.8, 7.2, 1.2);
    fist.fillRoundedRect(-0.5, -3.8, 2.8, 7.5, 1.2);
    fist.fillRoundedRect(2.7, -3.4, 2.6, 6.8, 1.2);
    fist.lineStyle(1.1, 0x0b0e14, 0.95);
    fist.lineBetween(-0.8, -3.5, -0.8, 3.8);
    fist.lineBetween(2.5, -3.5, 2.5, 3.8);
    // Orange tactical knuckle band matching the camper glove trim.
    fist.lineStyle(1.6, accentCol, 0.95).lineBetween(-3.5, -3.8, 3.5, -3.8);

    return this.scene.add.container(WARRIOR_RIG.shoulderX, WARRIOR_RIG.shoulderY, [sleeve, sword, fist]);
  }

  private buildEnemyClawGrip(): Phaser.GameObjects.Graphics {
    const claw = this.scene.add.graphics();
    claw.fillStyle(0x1b151a, 1).fillRoundedRect(-5, -4.8, 10, 9.6, 3.5);
    claw.lineStyle(1.8, 0x090608, 1).strokeRoundedRect(-5, -4.8, 10, 9.6, 3.5);
    // Sharp pale claws wrapping around the cursed katana hilt.
    claw.fillStyle(0x523942, 1);
    claw.fillRoundedRect(-3.5, -3.5, 2.4, 6.8, 1);
    claw.fillRoundedRect(-0.4, -3.8, 2.4, 7.2, 1);
    claw.fillRoundedRect(2.5, -3.4, 2.3, 6.6, 1);
    return claw;
  }

  setState(state: BrawlerState, durationMs = 0) {
    this.state = state;
    this.timeLeft = durationMs;
    this.duration = durationMs;
    this.draw();
  }

  show(state: BrawlerState, timeLeft: number, duration: number) {
    this.state = state;
    this.timeLeft = timeLeft;
    this.duration = duration;
  }

  tick(deltaMs: number): boolean {
    let finished = false;
    if (this.timeLeft > 0) {
      this.timeLeft -= deltaMs;
      finished = this.timeLeft <= 0;
    }

    this.animate(deltaMs);
    return finished;
  }

  animate(deltaMs: number) {
    this.clockMs += deltaMs;
    this.invulnerableMs = Math.max(0, this.invulnerableMs - deltaMs);
    this.hitFlashMs = Math.max(0, this.hitFlashMs - deltaMs);

    const rawDx = this.x - this.prevX;
    const rawDy = this.y - this.prevY;
    this.prevX = this.x;
    this.prevY = this.y;

    const teleported = Math.hypot(rawDx, rawDy) > 120;
    const canWalk = this.state === 'ready' || this.state === 'parry' || this.state === 'cooldown';
    const moveDx = !teleported && canWalk ? rawDx : 0;
    const moveDy = !teleported && canWalk ? rawDy : 0;
    const next = advanceWalkCycle(this.walk, moveDx, moveDy, deltaMs, this.facing);
    this.walk = next.state;
    if (next.stepped && this.onStep) this.onStep(this.x, this.y, this.facing);

    this.draw();
  }

  flashHit() {
    this.hitFlashMs = 90;
  }

  addToSkewer(textureKey: string) {
    const skewer = this.shoulderSkewer;
    if (skewer && this.skewerCount < BRAWLER.skewerVisualCap) {
      const chunk = this.scene.add
        .image(WARRIOR_RIG.skewerChunkStart + this.skewerCount * WARRIOR_RIG.skewerChunkStep, 0, textureKey)
        .setAngle((this.skewerCount % 3 - 1) * 9);
      fitIcon(chunk, 17);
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
      skewer.setAngle(WARRIOR_RIG.skewerAngle);
      this.scene.tweens.add({
        targets: skewer,
        angle: WARRIOR_RIG.skewerAngle - FEEL.skewerPop.bounceDeg,
        duration: FEEL.skewerPop.bounceMs,
        yoyo: true,
        ease: 'Sine.easeOut',
      });
    }
    this.skewerCount += 1;
  }

  get headY(): number {
    return this.y + FEEL.floatText.headY * this.sprite.scaleY;
  }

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

  private draw() {
    const { state, clockMs } = this;
    const walkPose = computeWalkPose(this.walk);

    // Depth sorting: whoever stands lower on the screen is drawn in front.
    this.sprite.setPosition(this.x, this.y).setDepth(this.y);
    this.visual.scaleX = this.facing;
    this.shadow.setScale(walkPose.shadowScaleX, 1);

    // Blink while invulnerable; fade while the parry is on cooldown.
    const blinking = this.invulnerableMs > 0 && Math.floor(clockMs / 80) % 2 === 0;
    this.sprite.alpha = blinking ? 0.35 : state === 'cooldown' ? 0.6 : 1;

    // Katana thrust / cleave extension.
    let thrust = 0;
    if (state === 'lunge' && this.duration > 0) thrust = 1 - Math.max(this.timeLeft, 0) / this.duration;
    if (state === 'recover') thrust = 1;

    // Articulated leg stride (warriors) & stepping monster feet (ingredients).
    if (this.backLeg && this.frontLeg) {
      if (state === 'lunge') {
        this.backLeg.setPosition(WARRIOR_RIG.backHipX - 3, WARRIOR_RIG.hipY + 1).setAngle(28);
        this.frontLeg.setPosition(WARRIOR_RIG.frontHipX + 4, WARRIOR_RIG.hipY + 1).setAngle(-24);
      } else {
        const idleBlend = 1 - this.walk.blend;
        this.backLeg
          .setPosition(WARRIOR_RIG.backHipX, WARRIOR_RIG.hipY + walkPose.bodyBobY * 0.45 - walkPose.leftFootLift)
          .setAngle(walkPose.leftLegAngle + 6 * idleBlend);
        this.frontLeg
          .setPosition(WARRIOR_RIG.frontHipX, WARRIOR_RIG.hipY + walkPose.bodyBobY * 0.45 - walkPose.rightFootLift)
          .setAngle(walkPose.rightLegAngle - 6 * idleBlend);
      }
    } else if (this.backFoot && this.frontFoot) {
      const lungeSpread = state === 'lunge' ? 8 : 0;
      this.backFoot.setPosition(ENEMY_RIG.backFootX + walkPose.leftFootOffsetX - lungeSpread, -3.5 - walkPose.leftFootLift);
      this.frontFoot.setPosition(ENEMY_RIG.frontFootX + walkPose.rightFootOffsetX + lungeSpread, -3.5 - walkPose.rightFootLift);
    }

    // Weapon arm & katana animation.
    if (this.swordArm) {
      const armSwing = state === 'ready' ? walkPose.armSwingDeg : 0;
      this.swordArm.setPosition(WARRIOR_RIG.shoulderX + 5 * thrust, WARRIOR_RIG.shoulderY + 2 * thrust);
      this.swordArm.setAngle(WARRIOR_ARM_ANGLE[state] + armSwing);
      this.sword.setAngle(WARRIOR_WRIST_ANGLE[state]);
    } else {
      const bob = state === 'ready' ? walkPose.bodyBobY * 0.4 : 0;
      this.sword.setPosition(ENEMY_RIG.handX + 8 * thrust, ENEMY_RIG.handY + 4 * thrust + bob);
      this.sword.setAngle(ENEMY_KATANA_ANGLE[state] + (state === 'ready' ? walkPose.armSwingDeg * 0.7 : 0));
    }

    // Crescent katana slash & parry deflect arcs.
    const showSlash = state === 'recover' && this.duration > 0 && this.timeLeft > this.duration * 0.3;
    this.slashArc.setVisible(showSlash);
    if (showSlash) this.slashArc.setAlpha(Math.min(1, (this.timeLeft / this.duration) * 1.45));
    const showSpecial = this.isWarrior && state === 'lunge';
    this.specialArc.setVisible(showSpecial);
    if (showSpecial) this.specialArc.setAlpha(0.75 + 0.25 * Math.sin(clockMs / 35));
    const showParry = this.isWarrior && state === 'parry';
    this.parryArc.setVisible(showParry);
    if (showParry) this.parryArc.setAlpha(0.72 + 0.25 * Math.sin(clockMs / 40));

    if (this.specialCharged !== this.lastSpecialCharged) {
      this.lastSpecialCharged = this.specialCharged;
      this.blade.setFillStyle(this.specialCharged ? SPECIAL_GOLD : BLADE_STEEL);
      this.bladeGlow.setVisible(this.specialCharged);
      this.glow.setVisible(this.specialCharged);
      if (this.swordArt) {
        if (this.specialCharged) this.swordArt.setTint(0xffb74d);
        else if (!this.isWarrior) this.swordArt.setTint(0xd49a9a);
        else this.swordArt.clearTint();
      }
    }
    if (this.specialCharged) {
      this.bladeGlow.setAlpha(0.35 + 0.2 * Math.sin(clockMs / 90));
      this.glow.setAlpha(0.3 + 0.2 * Math.sin(clockMs / 120));
    }

    const idle = state === 'ready';
    const stunned = state === 'stunned';
    const idleBreath = idle ? Math.sin(clockMs / 210) * 1.8 * (1 - this.walk.blend) : 0;
    this.pose.y = walkPose.bodyBobY + idleBreath;
    const walkTilt = idle ? (this.isWarrior ? walkPose.bodyLeanDeg : walkPose.bodyLeanDeg * 0.7 + walkPose.waddleDeg) : 0;
    this.pose.angle =
      state === 'windup'
        ? -8
        : state === 'lunge'
          ? 7
          : state === 'hurt'
            ? 9
            : stunned
              ? Math.sin(clockMs / 55) * 7
              : walkTilt;
    this.pose.scaleX = 1 + thrust * 0.08;
    this.pose.scaleY = 1 - thrust * 0.06;

    // Telegraph: an enemy winding up flashes crimson with a red halo and "!".
    const warning = this.telegraphs && state === 'windup';
    const flashOn = warning && Math.floor(clockMs / 90) % 2 === 0;
    const bodyTint = this.hitFlashMs > 0 ? 1 : flashOn ? 2 : 0;
    if (bodyTint !== this.lastBodyTint) {
      this.lastBodyTint = bodyTint;
      if (bodyTint === 0) this.body.clearTint();
      else this.body.setTint(bodyTint === 1 ? 0xffffff : WARNING_RED).setTintMode(Phaser.TintModes.FILL);
    }
    this.warningGlow.setVisible(warning);
    if (warning) this.warningGlow.setAlpha(flashOn ? 0.58 : 0.26);
    this.warningMark.setVisible(warning);

    const auraColour = warning || (this.telegraphs && state === 'lunge') ? WARNING_RED : state === 'parry' ? PARRY_CYAN : STUN_YELLOW;
    const showAura = warning || (this.telegraphs && state === 'lunge') || state === 'parry' || stunned;
    this.aura.setVisible(showAura);
    if (showAura && auraColour !== this.lastAuraColour) {
      this.lastAuraColour = auraColour;
      this.aura.setStrokeStyle(3, auraColour, 0.92);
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
