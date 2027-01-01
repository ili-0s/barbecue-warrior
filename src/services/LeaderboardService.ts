// The offline leaderboard. Scores live in localStorage. If the browser blocks
// storage (private mode, sandboxed iframe) it quietly keeps them in memory
// instead. No Phaser in here, so every rule is unit tested.

import { isValidPlayerName } from '../combat/rules';
import { computeSkillGrade, isSkillGrade, type SkillGrade } from '../combat/scoring';

export interface ScoreDistribution {
  parryPoints: number;
  killPoints: number;
  skewerPoints: number;
  specialPoints: number;
  survivalBonus: number;
  reflexBonus: number;
  streakBonus: number;
  untouchableBonus: number;
  kills: number;
  parries: number;
  hitsTaken: number;
  survived: boolean;
}

export interface ScoreEntry {
  name: string; // the player's name, 1 to 20 characters
  score: number; // total skill points
  skewerCount: number; // ingredients collected on the shoulder skewer
  avgReactionMs: number | null; // null when the player never parried
  maxStreak: number;
  grade: SkillGrade;
  warriorId: string; // 'male' | 'female' (or legacy ingredient id)
  distribution?: ScoreDistribution; // itemized score distribution shown on leaderboard click
}

// The subset of the browser's Storage that this service needs.
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const LEADERBOARD_KEY = 'barbecue-warrior.leaderboard.v2';
export const MAX_ENTRIES = 10;

// Best first: higher skill score wins; a tie goes to the faster average parry;
// a further tie goes to the longer parry streak.
export function compareEntries(a: ScoreEntry, b: ScoreEntry): number {
  if (a.score !== b.score) return b.score - a.score;
  const aMs = a.avgReactionMs ?? Number.POSITIVE_INFINITY;
  const bMs = b.avgReactionMs ?? Number.POSITIVE_INFINITY;
  if (aMs !== bMs) return aMs - bMs;
  if (a.maxStreak !== b.maxStreak) return b.maxStreak - a.maxStreak;
  return 0;
}

export function sortEntries(entries: readonly ScoreEntry[]): ScoreEntry[] {
  // Array.sort is stable, so equal entries keep the order they were added in.
  return [...entries].sort(compareEntries);
}

function nonNegInt(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

function parseDistribution(raw: unknown): ScoreDistribution | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const d = raw as Record<string, unknown>;
  const hasAny =
    typeof d.parryPoints === 'number' ||
    typeof d.killPoints === 'number' ||
    typeof d.skewerPoints === 'number' ||
    typeof d.survivalBonus === 'number';
  if (!hasAny) return undefined;
  return {
    parryPoints: nonNegInt(d.parryPoints),
    killPoints: nonNegInt(d.killPoints),
    skewerPoints: nonNegInt(d.skewerPoints),
    specialPoints: nonNegInt(d.specialPoints),
    survivalBonus: nonNegInt(d.survivalBonus),
    reflexBonus: nonNegInt(d.reflexBonus),
    streakBonus: nonNegInt(d.streakBonus),
    untouchableBonus: nonNegInt(d.untouchableBonus),
    kills: nonNegInt(d.kills),
    parries: nonNegInt(d.parries),
    hitsTaken: nonNegInt(d.hitsTaken),
    survived: Boolean(d.survived),
  };
}

// Keeps only well-formed entries, so a damaged save can never crash the game.
export function parseEntries(raw: string | null): ScoreEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const valid: ScoreEntry[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    // Scores saved before player names existed used a 3-letter `initials` field.
    const savedName = typeof e.name === 'string' ? e.name : e.initials;
    if (typeof savedName !== 'string' || !isValidPlayerName(savedName)) continue;
    if (typeof e.score !== 'number' || !Number.isFinite(e.score)) continue;
    const ms = e.avgReactionMs;
    if (ms !== null && (typeof ms !== 'number' || !Number.isFinite(ms))) continue;
    const savedWarrior = typeof e.warriorId === 'string' ? e.warriorId : typeof e.ingredientId === 'string' ? e.ingredientId : 'male';
    const skewerCount = nonNegInt(e.skewerCount);
    const maxStreak = nonNegInt(e.maxStreak);
    const grade = isSkillGrade(e.grade) ? e.grade : computeSkillGrade(e.score, true, 1);
    const distribution = parseDistribution(e.distribution);
    const parsed: ScoreEntry = {
      name: savedName.trim(),
      score: Math.round(e.score),
      skewerCount,
      avgReactionMs: ms as number | null,
      maxStreak,
      grade,
      warriorId: savedWarrior,
    };
    if (distribution) parsed.distribution = distribution;
    valid.push(parsed);
  }
  return sortEntries(valid).slice(0, MAX_ENTRIES);
}

// Where this entry would land (1 = first) if it were added, or null if it would miss the board.
export function rankFor(entries: readonly ScoreEntry[], entry: ScoreEntry, max = MAX_ENTRIES): number | null {
  const position = sortEntries([...entries, entry]).indexOf(entry);
  return position >= 0 && position < max ? position + 1 : null;
}

export class LeaderboardService {
  private memory: ScoreEntry[] = [];
  private usingMemory = false;

  // Pass a fake storage in tests. With no argument it uses window.localStorage.
  constructor(
    private readonly storage: StorageLike | null = LeaderboardService.browserStorage(),
    private readonly key = LEADERBOARD_KEY,
  ) {
    if (!storage) this.usingMemory = true;
  }

  get isInMemory(): boolean {
    return this.usingMemory;
  }

  load(): ScoreEntry[] {
    if (!this.usingMemory && this.storage) {
      try {
        return parseEntries(this.storage.getItem(this.key));
      } catch {
        this.fallBackToMemory();
      }
    }
    return sortEntries(this.memory).slice(0, MAX_ENTRIES);
  }

  // Adds a score and returns its rank (1 = first), or null if it missed the board.
  add(entry: ScoreEntry): number | null {
    const current = this.load();
    const rank = rankFor(current, entry);
    this.save(sortEntries([...current, entry]).slice(0, MAX_ENTRIES));
    return rank;
  }

  // True when a score would make the top 10 (so the player is asked for a name).
  qualifies(score: number, avgReactionMs: number | null, maxStreak = 0): boolean {
    const probe: ScoreEntry = {
      name: 'probe',
      score,
      skewerCount: 0,
      avgReactionMs,
      maxStreak,
      grade: computeSkillGrade(score),
      warriorId: 'male',
    };
    return rankFor(this.load(), probe) !== null;
  }

  // Calls back when ANOTHER tab changes the board. Returns a function that stops listening.
  subscribe(onChange: () => void, target: Pick<Window, 'addEventListener' | 'removeEventListener'> | null = browserWindow()): () => void {
    if (!target) return () => undefined;
    const handler = (event: Event) => {
      const key = (event as StorageEvent).key;
      if (key === null || key === this.key) onChange(); // null means storage was cleared
    };
    target.addEventListener('storage', handler);
    return () => target.removeEventListener('storage', handler);
  }

  private save(entries: ScoreEntry[]) {
    this.memory = entries; // always keep a copy, in case storage fails later
    if (this.usingMemory || !this.storage) return;
    try {
      this.storage.setItem(this.key, JSON.stringify(entries));
    } catch {
      this.fallBackToMemory();
    }
  }

  private fallBackToMemory() {
    this.usingMemory = true;
  }

  private static browserStorage(): StorageLike | null {
    try {
      const storage = window.localStorage;
      // Some browsers hand out a storage object that throws on first use.
      const probe = '__bw_probe__';
      storage.setItem(probe, '1');
      storage.removeItem(probe);
      return storage;
    } catch {
      return null;
    }
  }
}

function browserWindow(): Window | null {
  return typeof window === 'undefined' ? null : window;
}
