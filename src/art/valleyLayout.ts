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