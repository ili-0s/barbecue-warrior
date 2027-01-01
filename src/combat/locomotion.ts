// Pure, Phaser-free walking locomotion math so fighters stride cleanly
// proportionally to actual ground travel with zero foot-skating.

import { FEEL } from '../config';

export interface WalkState {
  phase: number; // radians; one full left+right stride cycle is 2*PI
  blend: number; // 0 = planted combat stance, 1 = full stride
  forwardDir: number; // +1 walking forward, -1 backpedaling, 0 purely vertical
}

export interface WalkAdvanceResult {
  state: WalkState;
  stepped: boolean; // true on the exact frame a foot plants onto the ground
}

export interface WalkPose {
  leftLegAngle: number; // degrees around hip pivot
  rightLegAngle: number;
  leftFootOffsetX: number; // horizontal stride offset for ingredient feet
  rightFootOffsetX: number;
  leftFootLift: number; // vertical lift off ground (0..7)
  rightFootLift: number;
  bodyBobY: number; // vertical torso bounce (negative = up)
  bodyLeanDeg: number; // subtle lean in movement direction
  waddleDeg: number; // playful/menacing side swagger for ingredients
  armSwingDeg: number; // counter-swing for weapon arm
  shadowScaleX: number; // subtle shadow width pulse
}

export function createWalkState(): WalkState {
  return { phase: 0, blend: 0, forwardDir: 0 };
}

export function advanceWalkCycle(
  prev: WalkState,
  dx: number,
  dy: number,
  deltaMs: number,
  facing: 1 | -1,
): WalkAdvanceResult {
  const safeDt = Number.isFinite(deltaMs) && deltaMs > 0 ? deltaMs : 0;
  const seconds = safeDt / 1000;
  const dist = Math.hypot(dx, dy);
  const speed = seconds > 0 ? dist / seconds : 0;
  const moving = speed >= FEEL.walk.minSpeedPx;

  let phase = prev.phase;
  let stepped = false;
  if (moving) {
    const prevHalf = Math.floor(phase / Math.PI);
    phase += dist * FEEL.walk.strideRadPerPx;
    const nextHalf = Math.floor(phase / Math.PI);
    if (nextHalf > prevHalf && prev.blend >= 0.35) stepped = true;
    // Keep phase bounded so long runs never lose floating-point precision.
    if (phase > Math.PI * 1000) phase -= Math.PI * 1000;
  }

  const rate = moving ? FEEL.walk.blendInRate : FEEL.walk.blendOutRate;
  const factor = seconds > 0 ? 1 - Math.exp(-rate * seconds) : 0;
  const targetBlend = moving ? Math.min(1, speed / 150) : 0;
  let blend = prev.blend + (targetBlend - prev.blend) * factor;
  if (blend < 0.005) blend = 0;

  let forwardDir = prev.forwardDir;
  if (moving) {
    const dir = Math.abs(dx) > 0.25 ? Math.sign(dx) * facing : 0;
    forwardDir = prev.forwardDir + (dir - prev.forwardDir) * factor;
  } else {
    forwardDir *= Math.max(0, 1 - factor);
  }

  return { state: { phase, blend, forwardDir }, stepped };
}

export function computeWalkPose(state: WalkState): WalkPose {
  const { phase, blend, forwardDir } = state;
  const swing = Math.sin(phase);
  const strideBounce = Math.abs(swing);
  // Lifting a foot happens during its forward-pass half of the sine wave.
  const leftLift = Math.max(0, Math.cos(phase)) * 6.5 * blend;
  const rightLift = Math.max(0, -Math.cos(phase)) * 6.5 * blend;

  return {
    leftLegAngle: swing * 29 * blend,
    rightLegAngle: -swing * 29 * blend,
    leftFootOffsetX: swing * 9.5 * blend,
    rightFootOffsetX: -swing * 9.5 * blend,
    leftFootLift: leftLift,
    rightFootLift: rightLift,
    bodyBobY: -strideBounce * 4.2 * blend,
    bodyLeanDeg: (forwardDir >= 0 ? forwardDir * 5.5 : forwardDir * 3.0) * blend,
    waddleDeg: swing * 5.2 * blend,
    armSwingDeg: -swing * 6.5 * blend,
    shadowScaleX: 1 - 0.1 * strideBounce * blend,
  };
}
