import Phaser from 'phaser';
import { PLAYER_NAME_MAX, cleanPlayerName, isValidPlayerName } from '../combat/rules';
import { getIngredient } from '../data/roster';
import { applyNameKey } from '../services/idle';
import type { RunResult } from './BrawlerScene';
import {
  COLOUR,
  CREAM,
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
  watchIdle,
} from './ui';

const INPUT_LOCK_MS = 700; // ignore key mashing from the end of the run
const CURSOR_BLINK_MS = 530;
const NAME_BOX = { x: 860, y: 790, width: 840, height: 110 };

// Shows the run's stats. A score that makes the top 10 asks for a player name
// of 1 to 20 characters.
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
  private warned = false; // Enter was pressed with no name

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
    const board = getBoard(this);
    this.qualifies = board.qualifies(result.skewerScore, result.avgReactionMs);
    this.unlockAt = this.time.now + INPUT_LOCK_MS;

    addValleyBackdrop(this);
    addTitle(this, result.survived ? "TIME'S UP!" : 'YOU GOT GRILLED!', 100, SIZE.title);
    this.add
      .text(SCREEN.width / 2, 185, getIngredient(result.ingredientId).name, { ...FONT, fontSize: `${SIZE.big}px`, fontStyle: 'bold', color: ORANGE })
      .setOrigin(0.5)
      .setStroke('#1b1226', 6);

    // The run's numbers.
    drawPanel(this, SCREEN.width / 2, 450, 1100, 340, { alpha: 0.86, radius: 40, edgeWidth: 5 });
    this.add.text(SCREEN.width / 2, 340, 'SKEWER SCORE', { ...FONT, fontSize: `${SIZE.small}px`, fontStyle: 'bold', color: MUTED }).setOrigin(0.5);
    this.add
      .text(SCREEN.width / 2, 430, String(result.skewerScore), { ...FONT, fontSize: '124px', fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5)
      .setStroke('#1b1226', 12);

    const reaction = result.avgReactionMs === null ? '\u2014' : `${result.avgReactionMs} ms`;
    this.add
      .text(SCREEN.width / 2 - 270, 545, `Avg parry  ${reaction}`, { ...FONT, fontSize: `${SIZE.body}px`, color: CREAM })
      .setOrigin(0.5);
    this.add
      .text(SCREEN.width / 2 + 270, 545, `Best streak  ${result.maxParryStreak}`, { ...FONT, fontSize: `${SIZE.body}px`, color: CREAM })
      .setOrigin(0.5);

    if (this.qualifies) this.buildNameEntry();
    else this.buildNotRanked();

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => this.onKey(event));
    this.input.on('pointerdown', () => {
      if (this.time.now < this.unlockAt) return;
      if (!this.qualifies) this.scene.start('leaderboard');
    });

    // Nobody touched the booth: forget the run and go Home without saving.
    // Every key press restarts the countdown (see watchIdle).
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
      .text(x, y - 95, 'YOU MADE THE LEADERBOARD! ENTER YOUR NAME', { ...FONT, fontSize: `${SIZE.small}px`, fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5);

    drawPanel(this, x, y, width, height, { fill: 0x1b1226, alpha: 0.95, edge: COLOUR.gold, edgeWidth: 5, radius: 30 });
    this.nameText = this.add
      .text(x - width / 2 + 36, y, '', { ...FONT, fontSize: '60px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0, 0.5);
    this.cursor = this.add.rectangle(x - width / 2 + 36, y, 5, 70, 0xffd60a).setOrigin(0, 0.5);

    this.counter = this.add
      .text(x + width / 2 - 8, y + height / 2 + 34, '', { ...FONT, fontSize: `${SIZE.small}px`, color: MUTED })
      .setOrigin(1, 0.5);
    this.hint = this.add.text(x - width / 2 + 8, y + height / 2 + 34, '', { ...FONT, fontSize: `${SIZE.small}px`, color: MUTED }).setOrigin(0, 0.5);

    addButton(this, 1500, y, 300, 110, 'SAVE', () => this.submit(), { fontSize: SIZE.heading - 8 });
    this.refresh();
  }

  private buildNotRanked() {
    drawPanel(this, SCREEN.width / 2, 790, 1100, 150, { alpha: 0.8, radius: 36 });
    this.add
      .text(SCREEN.width / 2, 790, 'Not on the board this time.\nPress Enter or click to see the leaderboard', {
        ...FONT,
        fontSize: `${SIZE.body}px`,
        color: CREAM,
        lineSpacing: 12,
      })
      .setOrigin(0.5);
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
    this.cursorMs = 0; // the cursor shows while typing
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
      score: result.skewerScore,
      avgReactionMs: result.avgReactionMs,
      maxStreak: result.maxParryStreak,
      ingredientId: result.ingredientId,
    });
    this.scene.start('leaderboard', { highlight: name, rank });
  }

  private refresh() {
    if (!this.qualifies) return;
    const { x, width } = NAME_BOX;
    const left = x - width / 2 + 36;
    const room = width - 72;

    this.nameText.setText(this.name).setScale(1);
    if (this.nameText.width > room) this.nameText.setScale(room / this.nameText.width);
    this.cursor.setX(left + this.nameText.displayWidth + 6).setVisible(true);

    this.counter.setText(`${this.name.length} / ${PLAYER_NAME_MAX}`).setColor(this.name.length >= PLAYER_NAME_MAX ? DANGER : MUTED);
    if (this.warned) {
      this.hint.setText('Please type a name first (1-20 characters)').setColor(DANGER);
    } else {
      this.hint
        .setText(isValidPlayerName(this.name) ? 'Press Enter to save your score' : 'Letters, numbers, spaces, - and _')
        .setColor(MUTED);
    }
  }
}
