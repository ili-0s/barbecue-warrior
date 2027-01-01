import Phaser from 'phaser';
import { BOOTH } from '../config';
import { buildDistributionItems, formatPoints } from '../combat/scoring';
import { getWarrior, isWarriorId } from '../data/warriors';
import { fitIcon, warriorIconTexture } from '../art/textures';
import type { ScoreEntry } from '../services/LeaderboardService';
import {
  COLOUR,
  CREAM,
  CYAN,
  FONT,
  GOLD,
  MUTED,
  ORANGE,
  SCREEN,
  SIZE,
  addButton,
  addTitle,
  addValleyBackdrop,
  drawPanel,
  getBoard,
  gradeColor,
  logicalViewport,
  watchIdle,
} from './ui';

interface BoardData {
  readOnly?: boolean; // ?view=board: live display with no navigation buttons and no idle reset
  highlight?: string;
  rank?: number | null;
}

const TABLE = { x: SCREEN.width / 2, y: 356, width: 1096, height: 492, headerY: 132, firstRowY: 170, rowStep: 41, rowHeight: 35 };
const COLS = {
  rank: 150,
  name: 204,
  nameWidth: 314,
  warrior: 560,
  grade: 646,
  score: 774,
  skewer: 892,
  avg: 992,
  streak: 1090,
  chevron: 1152,
};

interface Row {
  bg: Phaser.GameObjects.Graphics;
  hover: Phaser.GameObjects.Graphics;
  mark: Phaser.GameObjects.Graphics;
  hit: Phaser.GameObjects.Rectangle;
  rank: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Image;
  grade: Phaser.GameObjects.Text;
  score: Phaser.GameObjects.Text;
  skewer: Phaser.GameObjects.Text;
  avg: Phaser.GameObjects.Text;
  streak: Phaser.GameObjects.Text;
  chevron: Phaser.GameObjects.Text;
  entry: ScoreEntry | null;
}

export class LeaderboardScene extends Phaser.Scene {
  private data0: BoardData = {};
  private rows: Row[] = [];
  private stopListening: (() => void) | null = null;
  private modal: Phaser.GameObjects.Container | null = null;
  private modalShade: Phaser.GameObjects.Rectangle | null = null;
  private onResizeModal: (() => void) | null = null;

  constructor() {
    super('leaderboard');
  }

  init(data: BoardData) {
    this.data0 = data ?? {};
    this.rows = [];
    this.modal = null;
    this.modalShade = null;
    this.onResizeModal = null;
  }

  create() {
    const { readOnly } = this.data0;
    addValleyBackdrop(this);
    addTitle(this, 'SKILL LEADERBOARD', 44, 40);
    this.add
      .text(SCREEN.width / 2, 82, 'Click any ranked player to view their score distribution', {
        ...FONT,
        fontSize: '15px',
        color: CYAN,
      })
      .setOrigin(0.5);

    drawPanel(this, TABLE.x, TABLE.y, TABLE.width, TABLE.height, {
      alpha: 0.92,
      radius: 14,
      edge: 0x2b3b52,
      edgeWidth: 2,
      accentTop: 0x38bdf8,
    });

    const head = (x: number, label: string, originX = 0.5) =>
      this.add
        .text(x, TABLE.headerY, label, { ...FONT, fontSize: '13px', fontStyle: 'bold', color: ORANGE })
        .setOrigin(originX, 0.5);
    head(COLS.rank, 'RANK');
    head(COLS.name, 'PLAYER', 0);
    head(COLS.warrior, 'HUNTER');
    head(COLS.grade, 'GRADE');
    head(COLS.score, 'SKILL SCORE');
    head(COLS.skewer, 'SKEWER');
    head(COLS.avg, 'AVG PARRY');
    head(COLS.streak, 'STREAK');

    for (let i = 0; i < BOOTH.boardRows; i++) this.rows.push(this.buildRow(i));
    this.render();

    this.events.once('shutdown', () => {
      this.closeDistribution();
      this.stopListening?.();
    });

    if (readOnly) {
      this.stopListening = getBoard(this).subscribe(() => this.render());
      this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
        if (event.key === 'Escape' && this.modal) this.closeDistribution();
      });
      return;
    }

    // Explicit dark modern navigation buttons (clicking anywhere else on the board never starts the game).
    addButton(this, SCREEN.width / 2 - 148, 652, 260, 52, 'PLAY AGAIN', () => this.scene.start('character'), {
      fontSize: 20,
      variant: 'primary',
    });
    addButton(this, SCREEN.width / 2 + 148, 652, 220, 52, 'HOME', () => this.scene.start('home'), {
      fontSize: 20,
      variant: 'secondary',
      accent: 0x38bdf8,
      hoverEdge: 0x38bdf8,
    });

    this.add
      .text(SCREEN.width / 2, 698, 'CLICK PLAYER: SCORE DISTRIBUTION     ENTER: PLAY AGAIN     ESC: HOME', {
        ...FONT,
        fontSize: '13px',
        color: MUTED,
      })
      .setOrigin(0.5);

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      if (this.modal) {
        if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') this.closeDistribution();
        return;
      }
      if (event.key === 'Escape') this.scene.start('home');
      else if (event.key === 'Enter' || event.key === ' ') this.scene.start('character');
    });
    watchIdle(this, () => this.scene.start('home'));
  }

  private buildRow(index: number): Row {
    const y = TABLE.firstRowY + index * TABLE.rowStep;
    const left = TABLE.x - TABLE.width / 2 + 20;
    const width = TABLE.width - 40;

    const bg = this.add.graphics();
    bg.fillStyle(index % 2 === 0 ? COLOUR.rowA : COLOUR.rowB, 0.92).fillRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 8);

    const hover = this.add.graphics().setVisible(false);
    hover
      .fillStyle(0x38bdf8, 0.14)
      .fillRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 8)
      .lineStyle(1.6, 0x38bdf8, 0.78)
      .strokeRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 8);

    const mark = this.add.graphics().setVisible(false);
    mark
      .fillStyle(COLOUR.gold, 0.14)
      .fillRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 8)
      .lineStyle(2, COLOUR.gold, 0.95)
      .strokeRoundedRect(left, y - TABLE.rowHeight / 2, width, TABLE.rowHeight, 8);

    const text = (x: number, originX: number, fontStyle = 'bold', size = 18) =>
      this.add.text(x, y, '', { ...FONT, fontSize: `${size}px`, fontStyle, color: '#f8fafc' }).setOrigin(originX, 0.5);

    const hit = this.add.rectangle(TABLE.x, y, width, TABLE.rowHeight, 0xffffff, 0);

    const row: Row = {
      bg,
      hover,
      mark,
      hit,
      rank: text(COLS.rank, 0.5, 'bold', 16),
      name: text(COLS.name, 0, 'bold', 18),
      icon: fitIcon(this.add.image(COLS.warrior, y, warriorIconTexture(this, 'male')), 30).setVisible(false),
      grade: text(COLS.grade, 0.5, 'bold', 19),
      score: text(COLS.score, 0.5, 'bold', 19),
      skewer: text(COLS.skewer, 0.5, 'normal', 16),
      avg: text(COLS.avg, 0.5, 'normal', 16),
      streak: text(COLS.streak, 0.5, 'normal', 16),
      chevron: text(COLS.chevron, 0.5, 'bold', 16),
      entry: null,
    };

    hit.on('pointerover', () => {
      if (!row.entry || this.modal) return;
      row.hover.setVisible(true);
      row.chevron.setColor(CYAN);
    });
    hit.on('pointerout', () => {
      row.hover.setVisible(false);
      row.chevron.setColor('#475569');
    });
    hit.on('pointerup', () => {
      if (!row.entry || this.modal) return;
      row.hover.setVisible(false);
      this.openDistribution(row.entry, index + 1);
    });

    return row;
  }

  private render() {
    const entries = getBoard(this).load();
    const { highlight } = this.data0;
    let marked = false;

    this.rows.forEach((row, index) => {
      const entry = entries[index] ?? null;
      row.entry = entry;
      row.rank.setText(`#${index + 1}`);
      if (!entry) {
        row.rank.setColor('#475569');
        row.name.setText('—').setColor('#475569').setScale(1);
        row.icon.setVisible(false);
        row.grade.setText('');
        row.score.setText('');
        row.skewer.setText('');
        row.avg.setText('');
        row.streak.setText('');
        row.chevron.setText('');
        row.mark.setVisible(false);
        row.hover.setVisible(false);
        row.hit.disableInteractive();
        return;
      }

      const isNew = !marked && highlight !== undefined && entry.name === highlight;
      if (isNew) marked = true;
      const colour = isNew ? GOLD : CREAM;

      row.rank.setColor(index === 0 ? GOLD : isNew ? GOLD : MUTED);
      row.name.setText(entry.name).setColor(colour).setScale(1);
      if (row.name.width > COLS.nameWidth) row.name.setScale(COLS.nameWidth / row.name.width);
      row.icon.setTexture(warriorIconTexture(this, entry.warriorId));
      fitIcon(row.icon, 30).setVisible(true);
      row.grade.setText(entry.grade).setColor(gradeColor(entry.grade));
      row.score.setText(formatPoints(entry.score)).setColor(isNew ? GOLD : CREAM);
      row.skewer.setText(`×${entry.skewerCount}`).setColor(MUTED);
      row.avg.setText(entry.avgReactionMs === null ? '—' : `${entry.avgReactionMs} ms`).setColor(entry.avgReactionMs !== null ? CYAN : MUTED);
      row.streak.setText(String(entry.maxStreak)).setColor(entry.maxStreak > 0 ? ORANGE : MUTED);
      row.chevron.setText('▸').setColor('#475569');
      row.mark.setVisible(isNew);
      row.hit.setInteractive({ useHandCursor: true });
    });
  }

  private openDistribution(entry: ScoreEntry, rank: number) {
    this.closeDistribution();

    const view = logicalViewport(this);
    const shade = this.add
      .rectangle(0, 0, view.width, view.height, 0x030712, 0.78)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(2000)
      .setInteractive();
    shade.on('pointerup', () => this.closeDistribution());
    this.modalShade = shade;

    const resize = () => {
      const next = logicalViewport(this);
      shade.setSize(next.width, next.height);
    };
    this.onResizeModal = resize;
    this.scale.on('resize', resize);

    const cx = SCREEN.width / 2;
    const cy = SCREEN.height / 2;
    const w = 880;
    const h = 548;
    const gradeHex = gradeColor(entry.grade);
    const gradeInt = Phaser.Display.Color.HexStringToColor(gradeHex).color;

    const items: Phaser.GameObjects.GameObject[] = [];
    // Click blocker inside the card so clicking inside the modal doesn't trigger the backdrop dismiss.
    const blocker = this.add.rectangle(cx, cy, w, h, 0x000000, 0).setInteractive();
    items.push(blocker);

    const panel = drawPanel(this, cx, cy, w, h, {
      fill: 0x090e19,
      alpha: 0.98,
      radius: 16,
      edge: 0x334155,
      edgeWidth: 2,
      accentTop: gradeInt,
    });
    items.push(panel);

    // Header: rank badge, warrior icon, player callsign, grade & total skill score.
    const headerY = cy - h / 2 + 54;
    const leftX = cx - w / 2 + 40;
    const rightX = cx + w / 2 - 40;

    const avatar = fitIcon(this.add.image(leftX + 24, headerY, warriorIconTexture(this, entry.warriorId)), 54);
    items.push(avatar);

    const hunterMeta = isWarriorId(entry.warriorId)
      ? `${getWarrior(entry.warriorId).name}  ·  ${getWarrior(entry.warriorId).role}`
      : `LEGACY HUNTER  ·  ${entry.warriorId.toUpperCase()}`;
    const nameLabel = this.add
      .text(leftX + 68, headerY - 14, `#${rank}   ${entry.name}`, { ...FONT, fontSize: '28px', fontStyle: 'bold', color: CREAM })
      .setOrigin(0, 0.5);
    if (nameLabel.width > 410) nameLabel.setScale(410 / nameLabel.width);
    items.push(
      nameLabel,
      this.add.text(leftX + 68, headerY + 18, hunterMeta, { ...FONT, fontSize: '14px', fontStyle: 'bold', color: ORANGE }).setOrigin(0, 0.5),
    );

    const gradeBox = drawPanel(this, rightX - 38, headerY, 74, 58, {
      fill: 0x111a2b,
      alpha: 0.96,
      radius: 10,
      edge: gradeInt,
      edgeWidth: 2.2,
    });
    items.push(
      gradeBox,
      this.add.text(rightX - 38, headerY, entry.grade, { ...FONT, fontSize: '30px', fontStyle: 'bold', color: gradeHex }).setOrigin(0.5),
      this.add.text(rightX - 94, headerY - 14, 'TOTAL SKILL SCORE', { ...FONT, fontSize: '11px', fontStyle: 'bold', color: MUTED }).setOrigin(1, 0.5),
      this.add.text(rightX - 94, headerY + 14, formatPoints(entry.score), { ...FONT, fontSize: '30px', fontStyle: 'bold', color: GOLD }).setOrigin(1, 0.5),
    );

    items.push(this.add.rectangle(cx, headerY + 46, w - 72, 1.5, 0x243247, 0.9));

    const bodyTop = headerY + 70;
    const dist = entry.distribution;
    if (dist) {
      items.push(
        this.add.text(leftX, bodyTop, 'SCORE DISTRIBUTION', { ...FONT, fontSize: '13px', fontStyle: 'bold', color: CYAN }).setOrigin(0, 0.5),
        this.add.text(rightX, bodyTop, 'POINTS   ·   SHARE', { ...FONT, fontSize: '12px', fontStyle: 'bold', color: MUTED }).setOrigin(1, 0.5),
      );

      const rows = buildDistributionItems(dist, entry.score);
      const barX = cx - 44;
      const barW = 290;
      const barH = 12;

      rows.forEach((row, idx) => {
        const ry = bodyTop + 32 + idx * 34;
        const active = row.points > 0;
        const colInt = Phaser.Display.Color.HexStringToColor(row.color).color;

        items.push(
          this.add.text(leftX, ry, row.label, { ...FONT, fontSize: '16px', fontStyle: row.key === 'parry' ? 'bold' : 'normal', color: active ? CREAM : MUTED }).setOrigin(0, 0.5),
        );

        const barGfx = this.add.graphics();
        barGfx.fillStyle(0x162033, 0.95).fillRoundedRect(barX, ry - barH / 2, barW, barH, 6);
        if (active) {
          const fillW = Math.max(8, Math.round((barW * row.percent) / 100));
          barGfx.fillStyle(colInt, 0.92).fillRoundedRect(barX, ry - barH / 2, fillW, barH, 6);
        }
        items.push(barGfx);

        items.push(
          this.add
            .text(rightX - 66, ry, active ? `+${formatPoints(row.points)}` : '+0', {
              ...FONT,
              fontSize: '16px',
              fontStyle: 'bold',
              color: active ? row.color : '#475569',
            })
            .setOrigin(1, 0.5),
          this.add
            .text(rightX, ry, `${row.percent}%`, {
              ...FONT,
              fontSize: '14px',
              fontStyle: 'bold',
              color: active ? MUTED : '#334155',
            })
            .setOrigin(1, 0.5),
        );
      });

      // Combat telemetry strip.
      const stripY = cy + h / 2 - 96;
      items.push(this.add.rectangle(cx, stripY - 22, w - 72, 1.5, 0x243247, 0.9));
      const reaction = entry.avgReactionMs === null ? '—' : `${entry.avgReactionMs} ms`;
      const outcome = dist.survived ? 'SURVIVED' : 'OVERWHELMED';
      items.push(
        this.add
          .text(
            cx,
            stripY,
            `PARRIES: ${dist.parries}   ·   AVG PARRY: ${reaction}   ·   MAX STREAK: ${entry.maxStreak}   ·   KILLS: ${dist.kills}   ·   SKEWERED: ${entry.skewerCount}   ·   HITS: ${dist.hitsTaken}   ·   ${outcome}`,
            { ...FONT, fontSize: '14px', fontStyle: 'bold', color: CREAM },
          )
          .setOrigin(0.5),
      );
    } else {
      const reaction = entry.avgReactionMs === null ? '—' : `${entry.avgReactionMs} ms`;
      items.push(
        this.add
          .text(cx, cy - 26, 'Legacy leaderboard record', { ...FONT, fontSize: `${SIZE.big}px`, fontStyle: 'bold', color: CREAM })
          .setOrigin(0.5),
        this.add
          .text(cx, cy + 16, 'Detailed category score distributions are recorded automatically for new runs.', {
            ...FONT,
            fontSize: '16px',
            color: MUTED,
          })
          .setOrigin(0.5),
        this.add
          .text(cx, cy + 68, `SKEWERED: ×${entry.skewerCount}     ·     AVG PARRY: ${reaction}     ·     MAX STREAK: ${entry.maxStreak}`, {
            ...FONT,
            fontSize: '17px',
            fontStyle: 'bold',
            color: CYAN,
          })
          .setOrigin(0.5),
      );
    }

    const closeBtn = addButton(this, cx, cy + h / 2 - 42, 200, 46, 'CLOSE', () => this.closeDistribution(), {
      fontSize: 18,
      variant: 'secondary',
      accent: 0x38bdf8,
      hoverEdge: 0x38bdf8,
    });
    items.push(closeBtn.container);

    this.modal = this.add.container(0, 0, items).setDepth(2001);
  }

  private closeDistribution() {
    if (this.onResizeModal) {
      this.scale.off('resize', this.onResizeModal);
      this.onResizeModal = null;
    }
    this.modal?.destroy(true);
    this.modal = null;
    this.modalShade?.destroy();
    this.modalShade = null;
  }
}
