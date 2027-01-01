// Game-feel rules with no Phaser in them, so they can be unit tested.

// A hit-stop freezes the action for a few frames when something lands.
// Overlapping stops do not add up: the longer one simply wins.
export class HitStop {
  private remainingMs = 0;

  get frozen(): boolean {
    return this.remainingMs > 0;
  }

  trigger(ms: number) {
    if (ms > this.remainingMs) this.remainingMs = ms;
  }

  // Give it the real frame time. It returns the time the game should advance:
  // 0 while frozen, and only the part of the frame left over once the freeze ends.
  advance(deltaMs: number): number {
    if (this.remainingMs <= 0) return deltaMs;
    const spent = Math.min(this.remainingMs, deltaMs);
    this.remainingMs -= spent;
    return deltaMs - spent;
  }

  clear() {
    this.remainingMs = 0;
  }
}

export interface FloatLook {
  rise: number; // pixels climbed over the whole life
  alpha: number; // 1 = fully visible, 0 = gone
  scale: number;
}

// How a floating label looks at a given age: it pops in, drifts up, then fades.
export function floatLook(ageMs: number, lifeMs: number, risePx: number, popMs: number, fadeMs: number): FloatLook {
  const t = lifeMs > 0 ? Math.min(Math.max(ageMs / lifeMs, 0), 1) : 1;
  const rise = risePx * (1 - (1 - t) * (1 - t)); // eases out
  const fadeStart = lifeMs - fadeMs;
  const alpha = ageMs <= fadeStart ? 1 : Math.max(0, 1 - (ageMs - fadeStart) / Math.max(fadeMs, 1));
  const p = popMs > 0 ? Math.min(Math.max(ageMs / popMs, 0), 1) : 1;
  const scale = 0.6 + 0.4 * p + 0.35 * Math.sin(p * Math.PI); // overshoots, then settles at 1
  return { rise, alpha, scale };
}

export function pickupLabel(name: string, points?: number): string {
  const base = `+1 ${name.toUpperCase()}`;
  return points && points > 0 ? `${base}  +${Math.round(points)}` : base;
}

export function parryLabel(reactionMs: number, points?: number): string {
  const base = `PARRY! ${Math.round(reactionMs)}ms`;
  return points && points > 0 ? `${base}  +${Math.round(points)}` : base;
}
