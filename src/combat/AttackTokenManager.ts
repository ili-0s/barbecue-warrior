// Keeps a crowd fair. An enemy must hold a token before it may walk into
// strike range and attack, and there are only a few tokens (2 by default).
// Everyone else waits at a distance, so parry cues stay readable.

export class AttackTokenManager {
  private readonly holders = new Set<number>();
  private lastAttackStartMs = Number.NEGATIVE_INFINITY;

  constructor(
    readonly maxTokens = 2,
    readonly minAttackGapMs = 0,
  ) {}

  get activeCount(): number {
    return this.holders.size;
  }

  has(id: number): boolean {
    return this.holders.has(id);
  }

  // Asks for a token. True if the enemy now holds one (or already did).
  request(id: number): boolean {
    if (this.holders.has(id)) return true;
    if (this.holders.size >= this.maxTokens) return false;
    this.holders.add(id);
    return true;
  }

  // Hands the token back. Safe to call for an enemy that holds none.
  release(id: number): void {
    this.holders.delete(id);
  }

  // A token holder asks to begin its windup. Refused while another attack
  // began too recently, so two telegraphs never start on top of each other.
  tryStartAttack(id: number, nowMs: number): boolean {
    if (!this.holders.has(id)) return false;
    if (nowMs - this.lastAttackStartMs < this.minAttackGapMs) return false;
    this.lastAttackStartMs = nowMs;
    return true;
  }

  reset(): void {
    this.holders.clear();
    this.lastAttackStartMs = Number.NEGATIVE_INFINITY;
  }
}
