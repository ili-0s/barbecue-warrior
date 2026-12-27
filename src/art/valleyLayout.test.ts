import { describe, expect, it } from 'vitest';
import { ART, BRAWLER } from '../config';
import {
  birdWrapSpan,
  cloudWrapSpan,
  flapFrame,
  shimmerAlpha,
  stallBuntingPoints,
  stallScreenPlacement,
  stallWorldX,
  viewportOffset,
  wrap,
} from './valleyLayout';

describe('valley layout helpers', () => {
  it('wraps positive and negative positions into a stable span', () => {
    expect(wrap(25, 100)).toBe(25);
    expect(wrap(125, 100)).toBe(25);
    expect(wrap(-25, 100)).toBe(75);
    expect(wrap(3, 0)).toBe(0);
  });

  it('recycles the single stall only while it is completely outside the view', () => {
    const halfWidth = ART.stall.width / 2;
    let previousWorldX = stallWorldX(0, BRAWLER.viewWidth, ART.stall.firstX, ART.stall.everyPx);
    let previousScreenX = previousWorldX;
    let visibleCount = Number(previousScreenX + halfWidth >= 0 && previousScreenX - halfWidth <= BRAWLER.viewWidth);

    for (let scrollX = 1; scrollX <= ART.stall.everyPx * 8; scrollX += 1) {
      const worldX = stallWorldX(scrollX, BRAWLER.viewWidth, ART.stall.firstX, ART.stall.everyPx);
      const screenX = worldX - scrollX;
      const visible = screenX + halfWidth >= 0 && screenX - halfWidth <= BRAWLER.viewWidth;
      if (worldX !== previousWorldX) {
        expect(previousScreenX + halfWidth).toBeLessThan(0);
        expect(screenX - halfWidth).toBeGreaterThan(BRAWLER.viewWidth);
      }
      if (visible) visibleCount += 1;
      expect(Number(visible)).toBeLessThanOrEqual(1);
      previousWorldX = worldX;
      previousScreenX = screenX;
    }
    expect(visibleCount).toBeGreaterThan(0);
  });

  it('places the stall according to the valley mode', () => {
    expect(stallScreenPlacement('home', 800, BRAWLER.viewWidth, ART.stall.homeX, ART.stall.firstX, ART.stall.everyPx)).toBe(ART.stall.homeX);
    expect(stallScreenPlacement('menu', 800, BRAWLER.viewWidth, ART.stall.homeX, ART.stall.firstX, ART.stall.everyPx)).toBeNull();
    expect(stallScreenPlacement('path', 800, BRAWLER.viewWidth, ART.stall.homeX, ART.stall.firstX, ART.stall.everyPx)).toBe(
      stallWorldX(800, BRAWLER.viewWidth, ART.stall.firstX, ART.stall.everyPx),
    );
  });

  it('alternates the bird wing frame over each flap period', () => {
    expect(flapFrame(0, 280)).toBe(0);
    expect(flapFrame(139, 280)).toBe(0);
    expect(flapFrame(140, 280)).toBe(1);
    expect(flapFrame(280, 280)).toBe(0);
    expect(flapFrame(100, 0)).toBe(0);
  });

  it('keeps river shimmer alpha in the configured range', () => {
    for (let age = -100; age <= ART.shimmer.lifetimeMs + 100; age += 25) {
      const alpha = shimmerAlpha(age, ART.shimmer.lifetimeMs, ART.shimmer.maxAlpha);
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThanOrEqual(ART.shimmer.maxAlpha);
    }
    expect(shimmerAlpha(ART.shimmer.lifetimeMs / 2, ART.shimmer.lifetimeMs, ART.shimmer.maxAlpha)).toBe(ART.shimmer.maxAlpha);
  });

  it('provides room to wrap pooled clouds and birds beyond both screen edges', () => {
    expect(cloudWrapSpan(1920, 240)).toBe(2160);
    expect(birdWrapSpan(1920, 64)).toBe(1984);
  });

  it('centres the 16:9 design frame inside wider or taller expanded viewports', () => {
    expect(viewportOffset(1920, 1080, 1920, 1080)).toEqual({ extraX: 0, extraY: 0 });
    expect(viewportOffset(2220, 1080, 1920, 1080)).toEqual({ extraX: 150, extraY: 0 });
    expect(viewportOffset(1920, 1280, 1920, 1080)).toEqual({ extraX: 0, extraY: 100 });
    expect(viewportOffset(1280, 720, 1920, 1080)).toEqual({ extraX: 0, extraY: 0 });
  });

  it('spaces bunting flags symmetrically along the sagging eave cord', () => {
    const pts = stallBuntingPoints(560, 440, 7);
    expect(pts).toHaveLength(7);
    expect(pts[0].x).toBeCloseTo(-pts[6].x, 5);
    expect(pts[0].y).toBeCloseTo(pts[6].y, 5);
    // Centre flag hangs lower along the sag than the outer flags
    expect(pts[3].y).toBeGreaterThan(pts[0].y);
    expect(stallBuntingPoints(560, 440, 0)).toEqual([]);
  });
});