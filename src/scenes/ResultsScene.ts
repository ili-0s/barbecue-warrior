import Phaser from 'phaser';
import { isValidInitials } from '../combat/rules';
import { getIngredient } from '../data/roster';
import { applyInitialsKey, INITIALS_LENGTH } from '../services/idle';
import type { RunResult } from './BrawlerScene';
import { FONT, GOLD, SCREEN, addTitle, drawBackdrop, getBoard, watchIdle } from './ui';

const INPUT_LOCK_MS = 700; // ignore key mashing from the end of the run

// Shows the run's stats. A score that makes the top 10 asks for 3-letter initials.
export class ResultsScene extends Phaser.Scene {
  private result!: RunResult;
  private initials = '';
  private qualifies = false;
  private saved = false;
  private unlockAt = 0;
  private initialsText!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;

  constructor() {
    super('results');
  }

  init(data: RunResult) {
    this.result = data;
    this.initials = '';
    this.saved = false;
  }

  create() {
    const { result } = this;
    const board = getBoard(this);
    this.qualifies = board.qualifies(result.skewerScore, result.avgReactionMs);
    this.unlockAt = this.time.now + INPUT_LOCK_MS;

    drawBackdrop(this);
    addTitle(this, result.survived ? "TIME'S UP!" : 'YOU GOT GRILLED!', 50, 46);
    this.add
      .text(SCREEN.width / 2, 100, getIngredient(result.ingredientId).name, { ...FONT, fontSize: '22px', color: '#ff8a3c' })
      .setOrigin(0.5);

    const reaction = result.avgReactionMs === null ? '—' : `${result.avgReactionMs} ms`;
    this.add
      .text(SCREEN.width / 2, 200, `Skewer Score  ${result.skewerScore}`, { ...FONT, fontSize: '52px', fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5);
    this.add
      .text(SCREEN.width / 2, 275, `Average parry reaction: ${reaction}\nMax parry streak: ${result.maxParryStreak}`, {
        ...FONT,
        fontSize: '28px',
        lineSpacing: 10,
      })
      .setOrigin(0.5);

    this.initialsText = this.add
      .text(SCREEN.width / 2, 395, '', { ...FONT, fontSize: '64px', fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5);
    this.hint = this.add.text(SCREEN.width / 2, 470, '', { ...FONT, fontSize: '22px' }).setOrigin(0.5);
    this.refresh();

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => this.onKey(event.key));
    this.input.on('pointerdown', () => {
      if (this.time.now < this.unlockAt) return;
      if (!this.qualifies) this.scene.start('leaderboard');
    });

    // Nobody touched the booth: forget the run and go Home without saving.
    watchIdle(this, () => this.scene.start('home'));
  }

  private onKey(key: string) {
    if (this.time.now < this.unlockAt) return;

    if (!this.qualifies) {
      if (key === 'Enter' || key === ' ') this.scene.start('leaderboard');
      return;
    }
    if (key === 'Enter') {
      this.submit();
      return;
    }
    this.initials = applyInitialsKey(this.initials, key);
    this.refresh();
  }

  private submit() {
    if (this.saved || !isValidInitials(this.initials)) return;
    this.saved = true;
    const { result } = this;
    const rank = getBoard(this).add({
      initials: this.initials,
      score: result.skewerScore,
      avgReactionMs: result.avgReactionMs,
      maxStreak: result.maxParryStreak,
      ingredientId: result.ingredientId,
    });
    this.scene.start('leaderboard', { highlight: this.initials, rank });
  }

  private refresh() {
    if (!this.qualifies) {
      this.initialsText.setText('');
      this.hint.setText('Not on the board this time.\nPress Enter or click to see the leaderboard');
      return;
    }
    const shown = this.initials.padEnd(INITIALS_LENGTH, '_').split('').join(' ');
    this.initialsText.setText(shown);
    this.hint.setText(
      isValidInitials(this.initials)
        ? 'Press Enter to save your score'
        : 'You made the leaderboard! Type 3 letters for your initials',
    );
  }
}
