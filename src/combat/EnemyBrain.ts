import { BRAWLER } from '../config';
import type { AttackTokenManager } from './AttackTokenManager';
import { scaleWindupMs } from './rules';

// One AI for every ingredient. What differs between them is only the numbers
// in BrainStats, which come from src/data/roster.ts.
//
// An enemy is always in exactly one phase:
//   flank    - no attack token: keeps to a spot at a safe distance, out of the player's lane
//   approach - holds a token: walks into strike range and lines up in depth
//   windup   - the telegraph (red flash). Stands still
//   lunge    - the thrust. Travels forward
//   recover  - pause after a thrust
//   stunned  - got parried
//   hurt     - flinching after being struck
// This file never touches Phaser, so it can be unit tested.

export type BrainPhase = 'flank' | 'approach' | 'windup' | 'lunge' | 'recover' | 'stunned' | 'hurt';

// What happened this frame that the scene needs to react to.
//   windup - the telegraph began (start the reaction-time clock)
//   lunge  - the thrust began
//   strike - the thrust ended: check whether it hit
export type BrainEvent = 'windup' | 'lunge' | 'strike';

export interface BrainBody {
  x: number;
  y: number;
  facing: 1 | -1;
}

export interface BrainStats {
  moveSpeed: number;
  windupMs: number;
  lungeMs: number;
  lungeSpeed: number;
  recoverMs: number;
}

export interface BrainWorld {
  nowMs: number;
  difficulty: number; // 0..1, see waveDifficulty in rules.ts
  target: { x: number; y: number };
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
}

const AI = BRAWLER.ai;

export class EnemyBrain {
  phase: BrainPhase = 'flank';
  timeLeft = 0; // time remaining in this phase; 0 means "stay here"
  duration = 0;
  windupStartMs = 0; // when the current (or latest) telegraph began

  private side: 1 | -1 = 1; // which side of the player it keeps to
  private flankDistance = 0;
  private flankLaneOffset = 0;
  private repositionMs = 0;
  private attackWaitMs: number;

  constructor(
    readonly id: number,
    private readonly body: BrainBody,
    private readonly stats: BrainStats,
    private readonly tokens: AttackTokenManager,
    private readonly rng: () => number = Math.random,
  ) {
    this.attackWaitMs = this.pick(AI.attackWaitMs);
  }

  // True while this enemy is one of the (at most two) active attackers.
  get attacking(): boolean {
    return this.phase === 'approach' || this.phase === 'windup' || this.phase === 'lunge';
  }

  // Call once per frame.
  update(deltaMs: number, world: BrainWorld): BrainEvent | null {
    switch (this.phase) {
      case 'flank':
        this.flank(deltaMs, world);
        return null;

      case 'approach':
        return this.approach(deltaMs, world);

      case 'windup':
        this.faceTarget(world);
        if (!this.countDown(deltaMs)) return null;
        this.enter('lunge', this.stats.lungeMs);
        return 'lunge';

      case 'lunge': {
        const step = (this.body.facing * this.stats.lungeSpeed * deltaMs) / 1000;
        this.body.x = clamp(this.body.x + step, world.bounds.minX, world.bounds.maxX);
        if (!this.countDown(deltaMs)) return null;
        this.enter('recover', this.stats.recoverMs);
        return 'strike';
      }

      case 'recover':
      case 'stunned':
        if (this.countDown(deltaMs)) this.backToFlank();
        return null;

      case 'hurt':
        if (this.countDown(deltaMs)) this.enter(this.tokens.has(this.id) ? 'approach' : 'flank');
        return null;
    }
  }

  // The player parried this enemy's thrust.
  stun(durationMs: number) {
    this.enter('stunned', durationMs);
  }

  // The player struck this enemy. An attack that has already begun is not
  // interrupted, so trading blows is never free. Returns true if it flinched.
  hurt(durationMs: number): boolean {
    if (this.phase === 'windup' || this.phase === 'lunge' || this.phase === 'stunned') return false;
    this.enter('hurt', durationMs);
    return true;
  }

  // The enemy was moved somewhere new (recycled): drop its token and start fresh.
  reset() {
    this.backToFlank();
  }

  // Call when the enemy dies or is removed, to free its attack token.
  dispose() {
    this.tokens.release(this.id);
  }

  private flank(deltaMs: number, world: BrainWorld) {
    const { target, bounds } = world;

    this.repositionMs -= deltaMs;
    if (this.repositionMs <= 0) this.pickFlankSpot(world);

    // Stay out of the player's lane. If the floor edge leaves too little room, use the other side.
    let spotY = clamp(target.y + this.flankLaneOffset, bounds.minY, bounds.maxY);
    if (Math.abs(spotY - target.y) < AI.flankLaneOffset.min) spotY = target.y - this.flankLaneOffset;
    const spotX = target.x + this.side * this.flankDistance;

    this.moveToward(spotX, spotY, this.stats.moveSpeed * AI.flankSpeedScale, deltaMs, world);
    this.faceTarget(world);

    this.attackWaitMs -= deltaMs;
    if (this.attackWaitMs <= 0 && this.tokens.request(this.id)) this.enter('approach');
  }

  private approach(deltaMs: number, world: BrainWorld): BrainEvent | null {
    const { target } = world;

    this.side = this.body.x >= target.x ? 1 : -1;
    this.moveToward(target.x + this.side * AI.strikeDistance, target.y, this.stats.moveSpeed, deltaMs, world);
    this.faceTarget(world);

    const closeEnough = Math.abs(this.body.x - target.x) <= AI.strikeRange;
    const linedUp = Math.abs(this.body.y - target.y) <= AI.strikeLaneAlign;
    if (!closeEnough || !linedUp || !this.tokens.tryStartAttack(this.id, world.nowMs)) return null;

    this.windupStartMs = world.nowMs;
    const windupMs = scaleWindupMs(this.stats.windupMs, world.difficulty, BRAWLER.windupSpeedup, BRAWLER.minWindupMs);
    this.enter('windup', windupMs);
    return 'windup';
  }

  private backToFlank() {
    this.tokens.release(this.id);
    this.attackWaitMs = this.pick(AI.attackWaitMs);
    this.repositionMs = 0; // pick a fresh spot straight away
    this.enter('flank');
  }

  // Picks the next spot to wait at. The route there must never cut through
  // the player, so it changes side only while clear of the player's lane, and
  // changes lane only while far away sideways.
  private pickFlankSpot(world: BrainWorld) {
    const dx = this.body.x - world.target.x;
    const dy = this.body.y - world.target.y;
    let side: 1 | -1 = dx >= 0 ? 1 : -1;
    let laneSide = dy >= 0 ? 1 : -1;

    if (Math.abs(dy) >= AI.flankLaneOffset.min && this.rng() < AI.flankSwitchSideChance) {
      side = side === 1 ? -1 : 1; // walk round to the player's other side
    } else if (Math.abs(dx) >= AI.flankDistance.min && this.rng() < 0.5) {
      laneSide = -laneSide;
    }

    this.side = side;
    this.flankDistance = this.pick(AI.flankDistance);
    this.flankLaneOffset = laneSide * this.pick(AI.flankLaneOffset);
    this.repositionMs = this.pick(AI.flankRepositionMs);
  }

  private moveToward(x: number, y: number, speed: number, deltaMs: number, world: BrainWorld) {
    const { bounds } = world;
    const goalX = clamp(x, bounds.minX, bounds.maxX);
    const goalY = clamp(y, bounds.minY, bounds.maxY);
    const dx = goalX - this.body.x;
    const dy = goalY - this.body.y;
    const distance = Math.hypot(dx, dy);
    const hurried = distance > AI.hurryDistance ? this.stats.moveSpeed * AI.hurrySpeedScale : speed;
    const step = (hurried * deltaMs) / 1000;

    if (distance <= step) {
      this.body.x = goalX;
      this.body.y = goalY;
    } else {
      this.body.x += (dx / distance) * step;
      this.body.y += (dy / distance) * step;
    }
  }

  private faceTarget(world: BrainWorld) {
    if (world.target.x !== this.body.x) this.body.facing = world.target.x > this.body.x ? 1 : -1;
  }

  private enter(phase: BrainPhase, durationMs = 0) {
    this.phase = phase;
    this.timeLeft = durationMs;
    this.duration = durationMs;
  }

  // Returns true on the frame the current phase runs out.
  private countDown(deltaMs: number): boolean {
    this.timeLeft -= deltaMs;
    return this.timeLeft <= 0;
  }

  private pick(range: { min: number; max: number }): number {
    return range.min + this.rng() * (range.max - range.min);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
