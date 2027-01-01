import { describe, expect, it } from 'vitest';
import { applyNameKey, IdleTimer } from './idle';
import {
  LEADERBOARD_KEY,
  LeaderboardService,
  MAX_ENTRIES,
  parseEntries,
  rankFor,
  sortEntries,
  type ScoreEntry,
  type StorageLike,
} from './LeaderboardService';

import { computeSkillGrade } from '../combat/scoring';

function entry(name: string, score: number, avgReactionMs: number | null = 300, maxStreak = 0): ScoreEntry {
  return {
    name,
    score,
    skewerCount: 6,
    avgReactionMs,
    maxStreak,
    grade: computeSkillGrade(score),
    warriorId: 'male',
  };
}

class FakeStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

class BrokenStorage implements StorageLike {
  getItem(): string | null {
    throw new Error('blocked');
  }
  setItem(): void {
    throw new Error('blocked');
  }
}

describe('sortEntries', () => {
  it('puts the higher score first', () => {
    expect(sortEntries([entry('AAA', 3), entry('BBB', 9), entry('CCC', 5)]).map((e) => e.name)).toEqual([
      'BBB',
      'CCC',
      'AAA',
    ]);
  });

  it('breaks a tie with the faster average reaction time', () => {
    const sorted = sortEntries([entry('SLO', 5, 400), entry('FAS', 5, 180)]);
    expect(sorted.map((e) => e.name)).toEqual(['FAS', 'SLO']);
  });

  it('ranks a player who never parried below a tied player who did', () => {
    const sorted = sortEntries([entry('NOP', 5, null), entry('PAR', 5, 900)]);
    expect(sorted.map((e) => e.name)).toEqual(['PAR', 'NOP']);
  });

  it('breaks a tie on score and reaction with the longer parry streak', () => {
    const sorted = sortEntries([entry('LOW', 5000, 250, 3), entry('HI', 5000, 250, 8)]);
    expect(sorted.map((e) => e.name)).toEqual(['HI', 'LOW']);
  });

  it('keeps the earlier entry first on a full tie, and does not change the input', () => {
    const input = [entry('ONE', 5, 300), entry('TWO', 5, 300)];
    expect(sortEntries(input).map((e) => e.name)).toEqual(['ONE', 'TWO']);
    expect(input[0].name).toBe('ONE');
  });
});

describe('parseEntries', () => {
  it('returns an empty board for missing or broken data', () => {
    expect(parseEntries(null)).toEqual([]);
    expect(parseEntries('not json')).toEqual([]);
    expect(parseEntries('{"a":1}')).toEqual([]);
  });

  it('drops malformed entries and keeps the good ones', () => {
    const raw = JSON.stringify([
      entry('GOO', 4),
      { name: 'bad!', score: 9 },
      { name: '   ', score: 9 },
      { name: 'x'.repeat(21), score: 9 },
      { name: 'XYZ', score: 'x' },
      null,
    ]);
    expect(parseEntries(raw).map((e) => e.name)).toEqual(['GOO']);
  });

  it('keeps long names and the typed capitals', () => {
    const raw = JSON.stringify([entry('Mr Skewer-Master_01', 4), entry('ABCDEFGHIJKLMNOPQRST', 3)]);
    expect(parseEntries(raw).map((e) => e.name)).toEqual(['Mr Skewer-Master_01', 'ABCDEFGHIJKLMNOPQRST']);
  });

  it('still reads scores saved with the old 3-letter initials and ingredientId fields', () => {
    const raw = JSON.stringify([{ initials: 'OLD', score: 6200, avgReactionMs: 250, maxStreak: 2, ingredientId: 'paneer' }]);
    expect(parseEntries(raw)).toEqual([
      { name: 'OLD', score: 6200, skewerCount: 0, avgReactionMs: 250, maxStreak: 2, grade: 'B', warriorId: 'paneer' },
    ]);
  });

  it('persists and validates itemized score distributions for leaderboard inspection', () => {
    const storage = new FakeStorage();
    const board = new LeaderboardService(storage);
    const saved: ScoreEntry = {
      ...entry('ParryKing', 18400, 210, 9),
      distribution: {
        parryPoints: 9200,
        killPoints: 3600,
        skewerPoints: 1800,
        specialPoints: 600,
        survivalBonus: 1100,
        reflexBonus: 1200,
        streakBonus: 900,
        untouchableBonus: 0,
        kills: 19,
        parries: 14,
        hitsTaken: 1,
        survived: true,
      },
    };
    board.add(saved);
    const loaded = new LeaderboardService(storage).load();
    expect(loaded[0].distribution).toEqual(saved.distribution);
  });
});

describe('rankFor', () => {
  it('gives the rank a new score would take', () => {
    const board = [entry('AAA', 9), entry('BBB', 5)];
    expect(rankFor(board, entry('NEW', 7))).toBe(2);
    expect(rankFor(board, entry('NEW', 1))).toBe(3);
  });

  it('returns null when the board is full of better scores', () => {
    const board = Array.from({ length: MAX_ENTRIES }, (_, i) => entry('AAA', 20 - i));
    expect(rankFor(board, entry('LOW', 1))).toBeNull();
  });
});

describe('LeaderboardService with working storage', () => {
  it('saves, sorts and reloads scores', () => {
    const storage = new FakeStorage();
    const board = new LeaderboardService(storage);
    board.add(entry('AAA', 3));
    board.add(entry('BBB', 8));

    const reloaded = new LeaderboardService(storage).load();
    expect(reloaded.map((e) => e.name)).toEqual(['BBB', 'AAA']);
    expect(storage.data.has(LEADERBOARD_KEY)).toBe(true);
    expect(board.isInMemory).toBe(false);
  });

  it('keeps only the top 10', () => {
    const board = new LeaderboardService(new FakeStorage());
    for (let i = 0; i < 14; i++) board.add(entry('AAA', i));
    const scores = board.load().map((e) => e.score);
    expect(scores).toHaveLength(MAX_ENTRIES);
    expect(scores[0]).toBe(13);
  });

  it('reports the rank of the added score', () => {
    const board = new LeaderboardService(new FakeStorage());
    expect(board.add(entry('AAA', 5))).toBe(1);
    expect(board.add(entry('BBB', 9))).toBe(1);
    expect(board.add(entry('CCC', 1))).toBe(3);
  });

  it('says whether a score qualifies', () => {
    const board = new LeaderboardService(new FakeStorage());
    expect(board.qualifies(0, null)).toBe(true); // an empty board has room
    for (let i = 0; i < MAX_ENTRIES; i++) board.add(entry('AAA', 10 + i));
    expect(board.qualifies(5, 100)).toBe(false);
    expect(board.qualifies(50, 100)).toBe(true);
  });
});

describe('LeaderboardService when storage is blocked', () => {
  it('falls back to memory without throwing', () => {
    const board = new LeaderboardService(new BrokenStorage());
    expect(board.load()).toEqual([]);
    board.add(entry('AAA', 4));
    board.add(entry('BBB', 6));
    expect(board.load().map((e) => e.name)).toEqual(['BBB', 'AAA']);
    expect(board.isInMemory).toBe(true);
  });

  it('works with no storage at all', () => {
    const board = new LeaderboardService(null);
    board.add(entry('AAA', 2));
    expect(board.load()).toHaveLength(1);
    expect(board.isInMemory).toBe(true);
  });

  it('keeps earlier scores when storage fails on a later save', () => {
    class FlakyStorage extends FakeStorage {
      fail = false;
      setItem(key: string, value: string) {
        if (this.fail) throw new Error('quota');
        super.setItem(key, value);
      }
    }
    const storage = new FlakyStorage();
    const board = new LeaderboardService(storage);
    board.add(entry('AAA', 2));
    storage.fail = true;
    board.add(entry('BBB', 7));
    expect(board.load().map((e) => e.name)).toEqual(['BBB', 'AAA']);
  });
});

describe('cross-tab sync', () => {
  function fakeWindow() {
    const handlers = new Set<(event: Event) => void>();
    return {
      handlers,
      addEventListener: (_type: string, handler: (event: Event) => void) => void handlers.add(handler),
      removeEventListener: (_type: string, handler: (event: Event) => void) => void handlers.delete(handler),
      fire: (key: string | null) => handlers.forEach((h) => h({ key } as unknown as Event)),
    };
  }

  it('calls back for the leaderboard key and for a cleared storage only', () => {
    const win = fakeWindow();
    let calls = 0;
    new LeaderboardService(new FakeStorage()).subscribe(() => (calls += 1), win as never);
    win.fire('something-else');
    expect(calls).toBe(0);
    win.fire(LEADERBOARD_KEY);
    win.fire(null);
    expect(calls).toBe(2);
  });

  it('stops listening after unsubscribe', () => {
    const win = fakeWindow();
    const stop = new LeaderboardService(new FakeStorage()).subscribe(() => undefined, win as never);
    expect(win.handlers.size).toBe(1);
    stop();
    expect(win.handlers.size).toBe(0);
  });
});

describe('IdleTimer', () => {
  it('fires once after the limit', () => {
    const timer = new IdleTimer(30000);
    expect(timer.tick(29999)).toBe(false);
    expect(timer.tick(1)).toBe(true);
    expect(timer.tick(1000)).toBe(false);
  });

  it('restarts on touch', () => {
    const timer = new IdleTimer(30000);
    timer.tick(20000);
    timer.touch();
    expect(timer.tick(20000)).toBe(false);
    expect(timer.remainingMs).toBe(10000);
    expect(timer.tick(10000)).toBe(true);
  });

  it('can fire again after a touch', () => {
    const timer = new IdleTimer(1000);
    expect(timer.tick(1000)).toBe(true);
    timer.touch();
    expect(timer.tick(1000)).toBe(true);
  });
});

describe('applyNameKey', () => {
  it('types letters, digits, spaces, hyphens and underscores as typed', () => {
    let text = '';
    for (const key of ['M', 'r', ' ', 'B', 'b', 'Q', '-', '2', '_', 'x']) text = applyNameKey(text, key);
    expect(text).toBe('Mr BbQ-2_x');
  });

  it('stops at 20 characters', () => {
    let text = '';
    for (let i = 0; i < 30; i++) text = applyNameKey(text, 'a');
    expect(text).toHaveLength(20);
  });

  it('ignores symbols, named keys and a leading space', () => {
    for (const key of ['!', 'Enter', 'Shift', '.', 'é']) expect(applyNameKey('A', key)).toBe('A');
    expect(applyNameKey('', ' ')).toBe('');
  });

  it('backspace removes the last character and is safe when empty', () => {
    expect(applyNameKey('Ab', 'Backspace')).toBe('A');
    expect(applyNameKey('', 'Backspace')).toBe('');
  });
});
