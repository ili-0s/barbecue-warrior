import Phaser from 'phaser';

// A fighter is always in exactly ONE of these states. This is called a
// "state machine", and most game characters work this way.
export type FighterState =
  | 'ready' // on guard
  | 'windup' // about to attack
  | 'lunge' // opponent only: the thrust is on its way
  | 'recover' // just attacked
  | 'parry' // player only: parry is active
  | 'cooldown' // player only: parry missed
  | 'stunned'; // opponent only: got parried

// Skewer angle for each state, in degrees. 0 points at the other fighter,
// negative points up.
const SKEWER_ANGLE: Record<FighterState, number> = {
  ready: -25,
  windup: -70,
  lunge: 0,
  recover: 5,
  parry: -80,
  cooldown: 35,
  stunned: 30,
};

export class Fighter {
  state: FighterState = 'ready';
  timeLeft = 0; // time remaining in this state; 0 means "stay here"
  health: number;

  private duration = 0;
  private readonly homeX: number;
  private readonly facing: 1 | -1; // 1 looks right, -1 looks left
  private readonly sprite: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Rectangle;
  private readonly skewer: Phaser.GameObjects.Rectangle;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    colour: number,
    facing: 1 | -1,
    health: number,
  ) {
    this.homeX = x;
    this.facing = facing;
    this.health = health;

    // Plain shapes for now. Swap these for drawings once the game is fun.
    this.body = scene.add.rectangle(0, 0, 90, 100, colour);
    const eye = scene.add.circle(facing * 22, -20, 6, 0x222222);
    this.skewer = scene.add.rectangle(facing * 30, 15, 150, 8, 0xcfd3d8).setOrigin(0, 0.5);

    // A container moves all of its parts together.
    this.sprite = scene.add.container(x, y, [this.body, eye, this.skewer]);
    this.setState('ready');
  }

  setState(state: FighterState, durationMs = 0) {
    this.state = state;
    this.timeLeft = durationMs;
    this.duration = durationMs;

    const angle = SKEWER_ANGLE[state];
    this.skewer.setAngle(this.facing === 1 ? angle : 180 - angle);

    // Coloured outlines tell the player what is happening.
    if (state === 'lunge') this.body.setStrokeStyle(8, 0xff3b30);
    else if (state === 'parry') this.body.setStrokeStyle(8, 0x4fc3ff);
    else if (state === 'stunned') this.body.setStrokeStyle(8, 0xffd60a);
    else this.body.setStrokeStyle(0);

    this.sprite.x = this.homeX + (state === 'recover' ? this.facing * 50 : 0);
    this.sprite.alpha = state === 'cooldown' ? 0.6 : 1;
  }

  // Call once per frame. Returns true on the frame the current state ends.
  tick(deltaMs: number): boolean {
    if (this.timeLeft <= 0) return false;
    this.timeLeft -= deltaMs;

    if (this.state === 'lunge') {
      const progress = 1 - Math.max(this.timeLeft, 0) / this.duration;
      this.sprite.x = this.homeX + this.facing * 50 * progress;
    }

    return this.timeLeft <= 0;
  }
}
