import Phaser from 'phaser';
import { PLAYER_NAME_MAX, cleanPlayerName, isValidPlayerName } from '../combat/rules';
import { buildDistributionItems, formatPoints } from '../combat/scoring';
import { getWarrior } from '../data/warriors';
import { applyNameKey } from '../services/idle';
import type { RunResult } from './BrawlerScene';
import {
  COLOUR,
  CREAM,
  CYAN,
  DANGER,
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
  watchIdle,
} from './ui';

const INPUT_LOCK_MS = 700;
const CURSOR_BLINK_MS = 530;
const NAME_BOX = { x: 540, y: 582, width: 540, height: 60 };

export class ResultsScene extends Phaser.Scene {
  private result!: RunResult;
  private name = '';
  private qualifies = false;
  private saved = false;
  private unlockAt = 0;
  private cursorMs = 0;
  private nameText!: Phaser.GameObjects.Text;
  private cursor!: Phaser.GameObjects.Rectangle;
  private counter!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;
  private warned = false;

  constructor() {
    super('results');
  }

  init(data: RunResult) {
    this.result = data;
    this.name = '';
    this.saved = false;
    this.warned = false;
    this.cursorMs = 0;
  }

  create() {
    const { result } = this;
    const { breakdown } = result;
    const warrior = getWarrior(result.warriorId);
    const board = getBoard(this);
    this.qualifies = board.qualifies(breakdown.totalScore, result.avgReactionMs, result.maxParryStreak);
    this.unlockAt = this.time.now + INPUT_LOCK_MS;

    addValleyBackdrop(this);
    addTitle(this, result.survived ? 'DAWN SURVIVED' : 'OVERWHELMED', 52, 46);
    this.add
      .text(SCREEN.width / 2, 98, `${warrior.name}  ·  ${warrior.role}`, {
        ...FONT,
        fontSize: `${SIZE.body}px`,
        fontStyle: 'bold',
        color: ORANGE,
      })
      .setOrigin(0.5);

    // Main dark modern skill scorecard panel.
    drawPanel(this, SCREEN.width / 2, 310, 960, 356, { alpha: 0.92, radius: 14, edge: 0x2b3b52, edgeWidth: 2, accentTop: 0xf97316 });

    // Left side: Total Skill Score & Skill Grade badge.
    const leftX = 344;
    this.add.text(leftX, 178, 'TOTAL SKILL SCORE', { ...FONT, fontSize: '14px', fontStyle: 'bold', color: MUTED }).setOrigin(0.5);
    this.add
      .text(leftX, 236, formatPoints(breakdown.totalScore), { ...FONT, fontSize: '64px', fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5);

    drawPanel(this, leftX, 340, 176, 92, {
      fill: 0x111a2b,
      alpha: 0.95,
      radius: 12,
      edge: Phaser.Display.Color.HexStringToColor(gradeColor(breakdown.grade)).color,
      edgeWidth: 2.5,
    });
    this.add.text(leftX, 313, 'SKILL GRADE', { ...FONT, fontSize: '12px', fontStyle: 'bold', color: MUTED }).setOrigin(0.5);
    this.add
      .text(leftX, 352, breakdown.grade, {
        ...FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: gradeColor(breakdown.grade),
      })
      .setOrigin(0.5);

    // Vertical divider.
    this.add.rectangle(536, 286, 2, 266, 0x26354a, 0.9);

    // Right side: full 8-category skill score distribution.
    const rxLeft = 568;
    const rxRight = 1084;
    this.add.text(rxLeft, 158, 'SCORE DISTRIBUTION', { ...FONT, fontSize: '13px', fontStyle: 'bold', color: CYAN }).setOrigin(0, 0.5);
    const items = buildDistributionItems(breakdown, breakdown.totalScore);
    items.forEach((item, idx) => {
      const ry = 188 + idx * 30;
      this.add.text(rxLeft, ry, item.label, { ...FONT, fontSize: '15px', color: item.points > 0 ? CREAM : MUTED }).setOrigin(0, 0.5);
      const valText = item.points > 0 ? `+${formatPoints(item.points)}  (${item.percent}%)` : '+0';
      this.add
        .text(rxRight, ry, valText, { ...FONT, fontSize: '16px', fontStyle: 'bold', color: item.points > 0 ? item.color : '#475569' })
        .setOrigin(1, 0.5);
    });

    // Bottom performance telemetry strip inside the card.
    this.add.rectangle(SCREEN.width / 2, 434, 896, 1.5, 0x243247, 0.9);
    const reaction = result.avgReactionMs === null ? '—' : `${result.avgReactionMs} ms`;
    this.add
      .text(
        SCREEN.width / 2,
        460,
        `PARRIES: ${result.parries}     ·     AVG PARRY: ${reaction}     ·     MAX STREAK: ${result.maxParryStreak}     ·     KILLS: ${result.kills}     ·     SKEWERED: ${result.skewerScore}`,
        { ...FONT, fontSize: '15px', fontStyle: 'bold', color: CREAM },
      )
      .setOrigin(0.5);

    if (this.qualifies) this.buildNameEntry();
    else this.buildNotRanked();

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => this.onKey(event));
    watchIdle(this, () => this.scene.start('home'));
  }

  update(_time: number, delta: number) {
    if (!this.qualifies || this.saved) return;
    this.cursorMs += delta;
    this.cursor.setVisible(Math.floor(this.cursorMs / CURSOR_BLINK_MS) % 2 === 0);
  }

  private buildNameEntry() {
    const { x, y, width, height } = NAME_BOX;
    this.add
      .text(SCREEN.width / 2, y - 54, 'TOP 10 SKILL RANK ACHIEVED — ENTER YOUR CALLSIGN', {
        ...FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: GOLD,
      })
      .setOrigin(0.5);

    drawPanel(this, x, y, width, height, { fill: 0x090e18, alpha: 0.96, edge: COLOUR.gold, edgeWidth: 2, radius: 10 });
    this.nameText = this.add
      .text(x - width / 2 + 20, y, '', { ...FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0, 0.5);
    this.cursor = this.add.rectangle(x - width / 2 + 20, y, 3, 38, 0xfbbf24).setOrigin(0, 0.5);

    this.counter = this.add
      .text(x + width / 2 - 4, y + height / 2 + 20, '', { ...FONT, fontSize: '14px', color: MUTED })
      .setOrigin(1, 0.5);
    this.hint = this.add.text(x - width / 2 + 4, y + height / 2 + 20, '', { ...FONT, fontSize: '14px', color: MUTED }).setOrigin(0, 0.5);

    addButton(this, 945, y, 220, 64, 'SAVE RANK', () => this.submit(), { fontSize: 22, variant: 'primary' });
    this.refresh();
  }

  private buildNotRanked() {
    this.add
      .text(SCREEN.width / 2, 540, 'Missed the Top 10 this run — hone your parries to climb the ranks.', {
        ...FONT,
        fontSize: `${SIZE.small}px`,
        color: MUTED,
      })
      .setOrigin(0.5);
    addButton(this, SCREEN.width / 2 - 140, 606, 250, 54, 'LEADERBOARD', () => this.scene.start('leaderboard'), {
      fontSize: 20,
      variant: 'primary',
    });
    addButton(this, SCREEN.width / 2 + 140, 606, 230, 54, 'PLAY AGAIN', () => this.scene.start('character'), {
      fontSize: 20,
      variant: 'secondary',
      accent: 0x38bdf8,
      hoverEdge: 0x38bdf8,
    });
  }

  private onKey(event: KeyboardEvent) {
    if (this.time.now < this.unlockAt) return;
    const { key } = event;

    if (!this.qualifies) {
      if (key === 'Enter' || key === ' ') this.scene.start('leaderboard');
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === 'Enter') {
      this.submit();
      return;
    }
    this.name = applyNameKey(this.name, key);
    this.warned = false;
    this.cursorMs = 0;
    this.refresh();
  }

  private submit() {
    if (this.saved || this.time.now < this.unlockAt) return;
    if (!isValidPlayerName(this.name)) {
      this.warned = true;
      this.refresh();
      return;
    }
    this.saved = true;
    const { result } = this;
    const name = cleanPlayerName(this.name);
    const rank = getBoard(this).add({
      name,
      score: result.breakdown.totalScore,
      skewerCount: result.skewerScore,
      avgReactionMs: result.avgReactionMs,
      maxStreak: result.maxParryStreak,
      grade: result.breakdown.grade,
      warriorId: result.warriorId,
      distribution: {
        parryPoints: result.breakdown.parryPoints,
        killPoints: result.breakdown.killPoints,
        skewerPoints: result.breakdown.skewerPoints,
        specialPoints: result.breakdown.specialPoints,
        survivalBonus: result.breakdown.survivalBonus,
        reflexBonus: result.breakdown.reflexBonus,
        streakBonus: result.breakdown.streakBonus,
        untouchableBonus: result.breakdown.untouchableBonus,
        kills: result.kills,
        parries: result.parries,
        hitsTaken: result.hitsTaken,
        survived: result.survived,
      },
    });
    this.scene.start('leaderboard', { highlight: name, rank });
  }

  private refresh() {
    if (!this.qualifies) return;
    const { x, width } = NAME_BOX;
    const left = x - width / 2 + 20;
    const room = width - 40;

    this.nameText.setText(this.name).setScale(1);
    if (this.nameText.width > room) this.nameText.setScale(room / this.nameText.width);
    this.cursor.setX(left + this.nameText.displayWidth + 4).setVisible(true);

    this.counter.setText(`${this.name.length} / ${PLAYER_NAME_MAX}`).setColor(this.name.length >= PLAYER_NAME_MAX ? DANGER : MUTED);
    if (this.warned) {
      this.hint.setText('Enter a callsign first (1-20 characters)').setColor(DANGER);
    } else {
      this.hint
        .setText(isValidPlayerName(this.name) ? 'Press Enter to lock in your rank' : 'Letters, numbers, spaces, - and _')
        .setColor(MUTED);
    }
  }
}
