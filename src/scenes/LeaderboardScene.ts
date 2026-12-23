import Phaser from 'phaser';
import { BOOTH } from '../config';
import { getIngredient } from '../data/roster';
import { FONT, GOLD, SCREEN, addTitle, drawBackdrop, getBoard, watchIdle } from './ui';

interface BoardData {
  readOnly?: boolean; // ?view=board: a live display with no controls and no idle reset
  highlight?: string; // initials just saved, to point out
  rank?: number | null;
}

// The top 10. In read-only mode it refreshes when another tab saves a score.
export class LeaderboardScene extends Phaser.Scene {
  private data0: BoardData = {};
  private rows: Phaser.GameObjects.Text[] = [];
  private stopListening: (() => void) | null = null;

  constructor() {
    super('leaderboard');
  }

  init(data: BoardData) {
    this.data0 = data ?? {};
    this.rows = [];
  }

  create() {
    const { readOnly } = this.data0;
    drawBackdrop(this);
    addTitle(this, 'LEADERBOARD', 44, 42);

    this.add
      .text(SCREEN.width / 2, 92, 'RANK   NAME   SKEWER   AVG PARRY   STREAK   INGREDIENT', { ...FONT, fontSize: '16px', color: '#ff8a3c' })
      .setOrigin(0.5);
    for (let i = 0; i < BOOTH.boardRows; i++) {
      this.rows.push(
        this.add
          .text(SCREEN.width / 2, 126 + i * 32, '', { fontFamily: 'monospace', fontSize: '22px', color: '#ffffff' })
          .setOrigin(0.5),
      );
    }
    this.render();

    if (readOnly) {
      // The second-monitor display: update live, take no input, never reset.
      this.stopListening = getBoard(this).subscribe(() => this.render());
      this.events.once('shutdown', () => this.stopListening?.());
      return;
    }

    this.add
      .text(SCREEN.width / 2, 515, 'Enter / Click: play again      Esc: home', { ...FONT, fontSize: '16px' })
      .setOrigin(0.5)
      .setAlpha(0.75);
    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape') this.scene.start('home');
      else if (event.key === 'Enter' || event.key === ' ') this.scene.start('character');
    });
    this.input.on('pointerdown', () => this.scene.start('character'));
    watchIdle(this, () => this.scene.start('home'));
  }

  private render() {
    const entries = getBoard(this).load();
    const { highlight } = this.data0;
    let marked = false;

    this.rows.forEach((row, index) => {
      const entry = entries[index];
      if (!entry) {
        row.setText(`${String(index + 1).padStart(2)}.   ---`).setColor('#6b6078');
        return;
      }
      const ms = entry.avgReactionMs === null ? '  —  ' : `${String(entry.avgReactionMs).padStart(4)}ms`;
      const name = getIngredient(entry.ingredientId).name.slice(0, 14);
      row.setText(
        `${String(index + 1).padStart(2)}.  ${entry.initials}  ${String(entry.score).padStart(5)}  ${ms}  ${String(
          entry.maxStreak,
        ).padStart(5)}   ${name}`,
      );
      // Point out the score just saved (the first one that matches).
      const isNew = !marked && highlight !== undefined && entry.initials === highlight;
      if (isNew) marked = true;
      row.setColor(isNew ? GOLD : '#ffffff');
    });
  }
}
