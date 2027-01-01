import { describe, expect, it } from 'vitest';
import { advanceWalkCycle, computeWalkPose, createWalkState } from './locomotion';

describe('walking locomotion', () => {
  it('stays planted and neutral when not moving', () => {
    const start = createWalkState();
    const { state, stepped } = advanceWalkCycle(start, 0, 0, 16, 1);
    const pose = computeWalkPose(state);
    expect(stepped).toBe(false);
    expect(state.blend).toBe(0);
    expect(pose.leftLegAngle).toBe(0);
    expect(pose.rightLegAngle).toBe(-0);
    expect(pose.bodyBobY).toBe(-0);
    expect(pose.shadowScaleX).toBe(1);
  });

  it('ramps into an alternating stride proportional to ground travel and fires step events', () => {
    let state = createWalkState();
    let steps = 0;
    let maxSwing = 0;
    let minBob = 0;

    // Simulate walking right at ~360 px/s for 60 frames (~960 ms).
    for (let i = 0; i < 60; i++) {
      const next = advanceWalkCycle(state, 6, 0, 16, 1);
      state = next.state;
      if (next.stepped) steps += 1;
      const pose = computeWalkPose(state);
      maxSwing = Math.max(maxSwing, Math.abs(pose.leftLegAngle));
      minBob = Math.min(minBob, pose.bodyBobY);
      expect(pose.leftLegAngle).toBeCloseTo(-pose.rightLegAngle, 5);
    }

    expect(state.blend).toBeGreaterThan(0.9);
    expect(maxSwing).toBeGreaterThan(20);
    expect(minBob).toBeLessThan(-2);
    expect(steps).toBeGreaterThanOrEqual(3);
  });

  it('leans forward when running forward and slightly back when backpedaling', () => {
    let fwd = createWalkState();
    let back = createWalkState();
    for (let i = 0; i < 20; i++) {
      fwd = advanceWalkCycle(fwd, 6, 0, 16, 1).state;
      back = advanceWalkCycle(back, -6, 0, 16, 1).state;
    }
    expect(computeWalkPose(fwd).bodyLeanDeg).toBeGreaterThan(2);
    expect(computeWalkPose(back).bodyLeanDeg).toBeLessThan(-1);
  });

  it('smoothly blends back to idle stance after stopping', () => {
    let state = createWalkState();
    for (let i = 0; i < 20; i++) state = advanceWalkCycle(state, 6, 0, 16, 1).state;
    expect(state.blend).toBeGreaterThan(0.8);

    for (let i = 0; i < 40; i++) state = advanceWalkCycle(state, 0, 0, 16, 1).state;
    expect(state.blend).toBeLessThan(0.05);
  });
});
