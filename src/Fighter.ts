import Phaser from 'phaser';
import { ARENA, TUNING } from './config';

// A fighter is always in exactly ONE of these states. This is called a
// "state machine", and most game characters work this way.
export type FighterState =
  | 'ready' // on guard
  | 'windup' // about to attack
  | 'lunge' // opponent only: the thrust is on its way
  | 'recover' // just attacked
  | 'parry' // player only: parry is active
  | 'cooldown' // player only: parry missed
  | 'stunned'; // opponent only: got parried or dodged

export type AttackHeight = 'high' | 'low';

// Skewer angle for each state, in degrees. 0 points at the other fighter,
// negative points up.
const SKEWER_ANGLE: Record<FighterState, number> = {
  ready: -25,
  windup: -70,
  lunge: 0,
  recover: 0,
  parry: -80,
  cooldown: 35,
  stunned: 30,
};

export class Fighter {
  state: FighterState = 'ready';
  timeLeft = 0; // time remaining in this state; 0 means "stay here"
  health: number;

  // Position. Jumping and crouching are separate from the state above,
  // so you can, for example, parry while crouched.
  x: number;
  height = 0; // how far the feet are above the ground
  crouching = false;
  attackHeight: AttackHeight | null = null; // opponent only

  private velocityY = 0; // positive means moving up
  private duration = 0;
  private readonly facing: 1 | -1; // 1 looks right, -1 looks left
  private readonly sprite: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly eye: Phaser.GameObjects.Arc;
  private readonly skewer: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    x: number,
    colour: number,
    facing: 1 | -1,
    health: number,
  ) {
    this.x = x;
    this.facing = facing;
    this.health = health;

    // Plain shapes for now. Swap these for drawings once the game is fun.
    // The point (0, 0) is between the fighter's feet.
    this.body = scene.add.rectangle(0, 0, 90, 100, colour).setOrigin(0.5, 1);
    this.eye = scene.add.circle(facing * 22, -70, 6, 0x222222);
    this.skewer = scene.add.rectangle(0, 0, 150, 8, 0xcfd3d8).setOrigin(0, 0.5);
    this.label = scene.add
      .text(0, -135, '', { fontFamily: 'sans-serif', fontSize: '30px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);

    // A container moves all of its parts together.
    this.sprite = scene.add.container(x, ARENA.groundY, [this.body, this.eye, this.skewer, this.label]);
    this.setState('ready');
  }

  get airborne() {
    return this.height > 0;
  }

  jump() {
    if (!this.airborne && !this.crouching) this.velocityY = TUNING.jumpSpeed;
  }

  setState(state: FighterState, durationMs = 0) {
    this.state = state;
    this.timeLeft = durationMs;
    this.duration = durationMs;
    this.draw();
  }

  // Call once per frame. Returns true on the frame the current state ends.
  tick(deltaMs: number): boolean {
    this.fall(deltaMs / 1000);

    let finished = false;
    if (this.timeLeft > 0) {
      this.timeLeft -= deltaMs;
      finished = this.timeLeft <= 0;
    }

    this.draw();
    return finished;
  }

  // Gravity: pull the upward speed down a little every frame.
  private fall(seconds: number) {
    if (!this.airborne && this.velocityY <= 0) return;
    this.velocityY -= TUNING.gravity * seconds;
    this.height = Math.max(0, this.height + this.velocityY * seconds);
    if (this.height === 0) this.velocityY = 0;
  }

  // Makes the shapes match the fighter's position and state.
  private draw() {
    const { state, facing, crouching } = this;

    this.sprite.setPosition(this.x, ARENA.groundY - this.height);
    this.sprite.alpha = state === 'cooldown' ? 0.6 : 1;
    this.body.setScale(1, crouching ? 0.55 : 1);
    this.eye.y = crouching ? -38 : -70;

    // How far the skewer is pushed forward: 0 = not at all, 1 = fully.
    let thrust = 0;
    if (state === 'lunge') thrust = 1 - Math.max(this.timeLeft, 0) / this.duration;
    if (state === 'recover') thrust = 1;

    let skewerY = crouching ? -28 : -45;
    const attacking = state === 'lunge' || state === 'recover';
    if (attacking && this.attackHeight) skewerY = this.attackHeight === 'high' ? -80 : -20;

    const angle = SKEWER_ANGLE[state];
    this.skewer.setPosition(facing * (30 + 50 * thrust), skewerY);
    this.skewer.setAngle(facing === 1 ? angle : 180 - angle);

    // Coloured outlines and words tell the player what is happening.
    const warning = this.attackHeight === 'low' ? 0xc45cff : 0xff3b30;
    if (state === 'lunge') this.body.setStrokeStyle(8, warning);
    else if (state === 'parry') this.body.setStrokeStyle(8, 0x4fc3ff);
    else if (state === 'stunned') this.body.setStrokeStyle(8, 0xffd60a);
    else this.body.setStrokeStyle(0);

    this.label.setText(state === 'lunge' && this.attackHeight ? this.attackHeight.toUpperCase() : '');
  }
}
