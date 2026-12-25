import Phaser from 'phaser';
import { BOOTH } from '../config';
import { fitIcon, iconTexture } from '../art/textures';
import {
  COLOUR,
  CREAM,
  FONT,
  GOLD,
  MUTED,
  ORANGE,
  SCREEN,
  SIZE,
  addTitle,
  addValleyBackdrop,
  drawPanel,
  getBoard,
  watchIdle,
} from './ui';

interface BoardData {
  readOnly?: boolean; // ?view=board: a live display with no controls and no idle reset
  highlight?: string; // name just saved, to point out
  rank?: number | null;
}

// Column layout, in canvas pixels. The Name column is wide enough for 20 characters.
const TABLE = { x: SCREEN.width / 2, y: 548, width: 1440, height: 800, headerY: 196, firstRowY: 262, rowStep: 66, rowHeight: 58 };
const COLS = {
  rank: 330,
  name: 420,
  nameWidth: 560,
  icon: 1075,
  score: 1230,
  avg: 1420,
  streak: 1600,
};

interface Row {
  bg: Phaser.GameObjects.Graphics;
  mark: Phaser.GameObjects.Graphics;
  rank: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Image;
  score: Phaser.GameObjects.Text;
  avg: Phaser.GameObjects.Text;
  streak: Phaser.GameObjects.Text;
}

// The top 10. In read-only mode it refreshes when another tab saves a score.
export class LeaderboardScene extends Phaser.Scene {
  private data0: BoardData = {};
  private rows: Row[] = [];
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
    addValleyBackdrop(this);
    addTitle(this, 'LEADERBOARD', 84, SIZE.heading + 8);
    drawPanel(this, TABLE.x, TABLE.y, TABLE.width, TABLE.height, { alpha: 0.86, radius: 40, edgeWidth: 5 });

    const head = (x: number, label: string, originX = 0.5) =>
      this.add
        .text(x, TABLE.headerY, label, { ...FONT, fontSize: `${SIZE.hint}px`, fontStyle: 'bold', color: ORANGE })
        .setOrigin(originX, 0.5);
    head(COLS.rank, 'RANK');
    head(COLS.name, 'NAME', 0);
    head(COLS.icon, 'FOOD');
    head(COLS.score, 'SKEWER');
    head(COLS.avg, 'AVG PARRY');
    head(COLS.streak, 'STREAK');

    for (let i = 0; i < BOOTH.boardRows; i++) this.rows.push(this.buildRow(i));
    this.render();

    if (readOnly) {
      // The second-monitor display: update live, take no input, never reset.
      this.stopListening = getBoard(this).subscribe(() => this.render());
      this.events.once('shutdown', () => this.stopListening?.());
      return;
    }

    drawPanel(this, SCREEN.width / 2, 1020, 1100, 56, { alpha: 0.6, radius: 28, edgeWidth: 2 });
    this.add
      .text(SCREEN.width / 2, 1020, 'Enter / Click: play again     Esc: home', { ...FONT, fontSize: `${SIZE.hint}px`, color: MUTED })
      .setOrigin(0.5);
    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'Escape') this.scene.start('home');
      else if (event.key === 'Enter' || event.key === ' ') this.scene.start('character');
    });
    this.input.on('pointerdown', () => this.scene.start('character'));
    watchIdle(this, () => this.scene.start('home'));
  }

  private buildRow(index: number): Row {
    const y = TABLE.firstRowY + index * TABLE.rowStep;
    const left = TABLE.x - TABLE.width / 2 + 36;
    const width = TABLE.width - 72;

    const bg = this.add.graphics();
    bg.fillStyle(index % 2 === 0 ? COLOUR.rowA : COLOUR.rowB, 0.9).fillRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 18);
    const mark = this.add.graphics().setVisible(false);
    mark
      .fillStyle(COLOUR.gold, 0.18)
      .fillRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 18)
      .lineStyle(4, COLOUR.gold, 1)
      .strokeRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 18);

    const text = (x: number, originX: number, fontStyle = 'bold') =>
      this.add.text(x, y, '', { ...FONT, fontSize: `${SIZE.body - 2}px`, fontStyle, color: '#ffffff' }).setOrigin(originX, 0.5);
    return {
      bg,
      mark,
      rank: text(COLS.rank, 0.5),
      name: text(COLS.name, 0),
      icon: fitIcon(this.add.image(COLS.icon, y, iconTexture(this, 'paneer')), 46).setVisible(false),
      score: text(COLS.score, 0.5),
      avg: text(COLS.avg, 0.5, 'normal'),
      streak: text(COLS.streak, 0.5, 'normal'),
    };
  }

  private render() {
    const entries = getBoard(this).load();
    const { highlight } = this.data0;
    let marked = false;

    this.rows.forEach((row, index) => {
      const entry = entries[index];
      row.rank.setText(String(index + 1));
      if (!entry) {
        row.rank.setColor('#6b6078');
        row.name.setText('---').setColor('#6b6078').setScale(1);
        row.icon.setVisible(false);
        row.score.setText('');
        row.avg.setText('');
        row.streak.setText('');
        row.mark.setVisible(false);
        return;
      }

      // Point out the score just saved (the first one that matches).
      const isNew = !marked && highlight !== undefined && entry.name === highlight;
      if (isNew) marked = true;
      const colour = isNew ? GOLD : '#ffffff';

      row.rank.setColor(isNew ? GOLD : CREAM);
      row.name.setText(entry.name).setColor(colour).setScale(1);
      if (row.name.width > COLS.nameWidth) row.name.setScale(COLS.nameWidth / row.name.width);
      row.icon.setTexture(iconTexture(this, entry.ingredientId));
      fitIcon(row.icon, 46).setVisible(true);
      row.score.setText(String(entry.score)).setColor(colour);
      row.avg.setText(entry.avgReactionMs === null ? '\u2014' : `${entry.avgReactionMs} ms`).setColor(isNew ? GOLD : CREAM);
      row.streak.setText(String(entry.maxStreak)).setColor(isNew ? GOLD : CREAM);
      row.mark.setVisible(isNew);
    });
  }
}
