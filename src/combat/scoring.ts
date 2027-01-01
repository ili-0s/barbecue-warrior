// Pure, Phaser-free skill scoring rules. Everything here is tuned in SCORING
// inside src/config.ts and verified by unit tests in src/combat/scoring.test.ts.

import { SCORING } from '../config';

export type SkillGrade = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';

export const SKILL_GRADES: readonly SkillGrade[] = ['S+', 'S', 'A', 'B', 'C', 'D'];

export function isSkillGrade(value: unknown): value is SkillGrade {
  return typeof value === 'string' && (SKILL_GRADES as readonly string[]).includes(value);
}

// Streak multiplier starts at 1.0x and climbs +0.25x per consecutive parry
// after the first, capping at SCORING.maxMultiplier (3.0x at a 9-parry streak).
export function streakMultiplier(streak: number): number {
  if (!Number.isFinite(streak) || streak <= 1) return 1;
  return Math.min(SCORING.maxMultiplier, 1 + Math.floor(streak - 1) * SCORING.streakStep);
}

// Points awarded immediately for landing a parry. Faster reaction times and
// higher unbroken parry streaks pay dramatically more.
export function computeParryPoints(reactionMs: number, streak: number): number {
  const safeMs = Number.isFinite(reactionMs) ? Math.max(0, reactionMs) : SCORING.parrySpeedCutoffMs;
  const speedBonus = Math.min(
    SCORING.parrySpeedBonusCap,
    Math.max(0, Math.round((SCORING.parrySpeedCutoffMs - safeMs) * SCORING.parrySpeedBonusPerMs)),
  );
  return Math.round((SCORING.parryBase + speedBonus) * streakMultiplier(streak));
}

// Points awarded for killing an enemy. Harder late-wave enemies pay more,
// finishing a stunned (parried) enemy adds a bonus, and active streaks multiply it.
export function computeKillPoints(basePoints: number, streak: number, wasStunned: boolean): number {
  const safeBase = Number.isFinite(basePoints) ? Math.max(0, basePoints) : 0;
  const finisher = wasStunned ? SCORING.stunFinisherBonus : 0;
  return Math.round((safeBase + finisher) * streakMultiplier(streak));
}

// Extra bonus when a single Katana Slash special hits multiple enemies at once.
export function computeSpecialMultiBonus(hitsCount: number, streak: number): number {
  if (!Number.isFinite(hitsCount) || hitsCount <= 1) return 0;
  return Math.round((Math.floor(hitsCount) - 1) * SCORING.specialMultiKillBonus * streakMultiplier(streak));
}

// Points awarded when skewering a dropped ingredient onto the shoulder skewer.
export function computePickupPoints(basePoints: number, streak: number): number {
  const safeBase = Number.isFinite(basePoints) ? Math.max(0, basePoints) : 0;
  return Math.round(safeBase * SCORING.pickupScale * streakMultiplier(streak));
}

export interface RunSummaryInput {
  combatPoints?: number; // legacy/fallback combined combat points when individual buckets aren't supplied
  parryPoints?: number;
  killPoints?: number;
  skewerPoints?: number;
  specialPoints?: number;
  survived: boolean;
  remainingHealth: number;
  hitsTaken: number;
  avgReactionMs: number | null;
  maxStreak: number;
}

export interface ScoreBreakdown {
  parryPoints: number;
  killPoints: number;
  skewerPoints: number;
  specialPoints: number;
  combatPoints: number;
  survivalBonus: number;
  reflexBonus: number;
  streakBonus: number;
  untouchableBonus: number;
  totalScore: number;
  grade: SkillGrade;
}

export interface ScoreDistributionItem {
  key: string;
  label: string;
  points: number;
  percent: number; // 0..100 rounded integer share of totalScore
  color: string;
}

function clampPoints(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}

// End-of-run skill bonuses itemized so players see exactly what earned their rank.
export function computeScoreBreakdown(input: RunSummaryInput): ScoreBreakdown {
  const hasBuckets =
    input.parryPoints !== undefined ||
    input.killPoints !== undefined ||
    input.skewerPoints !== undefined ||
    input.specialPoints !== undefined;
  const parryPoints = clampPoints(input.parryPoints);
  const killPoints = hasBuckets ? clampPoints(input.killPoints) : clampPoints(input.combatPoints);
  const skewerPoints = clampPoints(input.skewerPoints);
  const specialPoints = clampPoints(input.specialPoints);
  const combatPoints = parryPoints + killPoints + skewerPoints + specialPoints;

  const hearts = Number.isFinite(input.remainingHealth) ? Math.max(0, Math.floor(input.remainingHealth)) : 0;
  const survivalBonus = input.survived ? SCORING.survivalBonus + hearts * SCORING.heartBonus : 0;
  const untouchableBonus = input.survived && input.hitsTaken <= 0 ? SCORING.untouchableBonus : 0;

  let reflexBonus = 0;
  if (input.avgReactionMs !== null && Number.isFinite(input.avgReactionMs) && input.avgReactionMs >= 0) {
    reflexBonus = Math.min(
      SCORING.avgReflexCap,
      Math.max(0, Math.round((SCORING.avgReflexCutoffMs - input.avgReactionMs) * SCORING.avgReflexPerMs)),
    );
  }

  const streak = Number.isFinite(input.maxStreak) ? Math.max(0, Math.floor(input.maxStreak)) : 0;
  const streakBonus = streak * SCORING.maxStreakBonusPer;
  const totalScore = combatPoints + survivalBonus + reflexBonus + streakBonus + untouchableBonus;
  const grade = computeSkillGrade(totalScore, input.survived, input.hitsTaken);

  return {
    parryPoints,
    killPoints,
    skewerPoints,
    specialPoints,
    combatPoints,
    survivalBonus,
    reflexBonus,
    streakBonus,
    untouchableBonus,
    totalScore,
    grade,
  };
}

export function computeSkillGrade(totalScore: number, survived = true, hitsTaken = 1): SkillGrade {
  const safe = Number.isFinite(totalScore) ? totalScore : 0;
  if (safe >= SCORING.gradeThresholds['S+'] || (safe >= SCORING.untouchableSPlusFloor && survived && hitsTaken <= 0)) {
    return 'S+';
  }
  if (safe >= SCORING.gradeThresholds.S) return 'S';
  if (safe >= SCORING.gradeThresholds.A) return 'A';
  if (safe >= SCORING.gradeThresholds.B) return 'B';
  if (safe >= SCORING.gradeThresholds.C) return 'C';
  return 'D';
}

export function buildDistributionItems(
  dist: Pick<
    ScoreBreakdown,
    'parryPoints' | 'killPoints' | 'skewerPoints' | 'specialPoints' | 'survivalBonus' | 'reflexBonus' | 'streakBonus' | 'untouchableBonus'
  >,
  totalScore: number,
): ScoreDistributionItem[] {
  const denom = Math.max(1, Math.round(totalScore));
  const raw: Array<Omit<ScoreDistributionItem, 'percent'>> = [
    { key: 'parry', label: 'Parry Mastery', points: clampPoints(dist.parryPoints), color: '#38bdf8' },
    { key: 'kills', label: 'Kills & Stun Finishers', points: clampPoints(dist.killPoints), color: '#f87171' },
    { key: 'skewer', label: 'Skewered Ingredients', points: clampPoints(dist.skewerPoints), color: '#fbbf24' },
    { key: 'special', label: 'Katana Slash Multi-Hits', points: clampPoints(dist.specialPoints), color: '#f97316' },
    { key: 'reflex', label: 'Avg Parry Reflex Bonus', points: clampPoints(dist.reflexBonus), color: '#7dd3fc' },
    { key: 'streak', label: 'Max Parry Streak Bonus', points: clampPoints(dist.streakBonus), color: '#fb923c' },
    { key: 'survival', label: 'Survival & Hearts Bonus', points: clampPoints(dist.survivalBonus), color: '#4ade80' },
    { key: 'untouchable', label: 'Untouchable No-Hit Bonus', points: clampPoints(dist.untouchableBonus), color: '#fde047' },
  ];
  return raw.map((item) => ({
    ...item,
    percent: totalScore > 0 ? Math.min(100, Math.round((item.points / denom) * 100)) : 0,
  }));
}

export function formatPoints(points: number): string {
  const safe = Number.isFinite(points) ? Math.max(0, Math.round(points)) : 0;
  return safe.toLocaleString('en-US');
}
