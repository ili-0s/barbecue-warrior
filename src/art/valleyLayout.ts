export type ValleyMode = 'home' | 'menu' | 'path';

export function wrap(value: number, span: number): number {
  if (span <= 0) return 0;
  return ((value % span) + span) % span;
}

export function stallWorldX(scrollX: number, viewW: number, firstX: number, everyPx: number): number {
  if (everyPx <= 0) return firstX;
  const viewCentre = scrollX + viewW / 2;
  return firstX + Math.round((viewCentre - firstX) / everyPx) * everyPx;
}

export function stallScreenPlacement(
  mode: ValleyMode,
  scrollX: number,
  viewW: number,
  homeX: number,
  firstX: number,
  everyPx: number,
): number | null {
  if (mode === 'menu') return null;
  if (mode === 'home') return homeX;
  return stallWorldX(scrollX, viewW, firstX, everyPx);
}

export function flapFrame(nowMs: number, periodMs: number): number {
  if (periodMs <= 0) return 0;
  return Math.floor(wrap(nowMs, periodMs) / (periodMs / 2));
}

export function shimmerAlpha(ageMs: number, lifetimeMs: number, maxAlpha: number): number {
  if (lifetimeMs <= 0) return 0;
  const progress = Math.max(0, Math.min(1, ageMs / lifetimeMs));
  const pulse = 1 - Math.abs(progress * 2 - 1);
  return pulse * Math.max(0, Math.min(1, maxAlpha));
}

export function cloudWrapSpan(viewW: number, cloudW: number): number {
  return viewW + cloudW;
}

export function birdWrapSpan(viewW: number, birdW: number): number {
  return viewW + birdW;
}

export function viewportOffset(viewW: number, viewH: number, designW: number, designH: number) {
  return {
    extraX: Math.max(0, (viewW - designW) / 2),
    extraY: Math.max(0, (viewH - designH) / 2),
  };
}

// Evenly spaced attachment points along the sagging awning camp-light cord of camper_van.svg
// (SVG cord: M132 184 Q282 204 432 184 inside 640x426), returned in centred container coordinates.
export function stallBuntingPoints(width: number, height: number, count: number): Array<{ x: number; y: number }> {
  if (count <= 0) return [];
  const scaleX = width / 640;
  const scaleY = height / 426;
  const points: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : 0.08 + (0.84 * i) / (count - 1);
    const omt = 1 - t;
    const svgX = omt * omt * 132 + 2 * omt * t * 282 + t * t * 432;
    const svgY = omt * omt * 184 + 2 * omt * t * 204 + t * t * 184;
    points.push({ x: (svgX - 320) * scaleX, y: (svgY - 213) * scaleY });
  }
  return points;
}