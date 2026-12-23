import Phaser from 'phaser';
import { FONT, GOLD, SCREEN, addTitle, drawBackdrop, getBoard } from './ui';

export class HomeScene extends Phaser.Scene {
  constructor() {
    super('home');
  }

  create() {
    drawBackdrop(this);
    addTitle(this, 'BARBECUE WARRIOR', 120, 64);
    this.add
      .text(SCREEN.width / 2, 185, 'SKEWER GAUNTLET', { ...FONT, fontSize: '30px', color: '#ff8a3c', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.add
      .text(SCREEN.width / 2, 250, 'Parry the red flash. Beat the ingredients.\nFill your skewer in 2 minutes.', {
        ...FONT,
        fontSize: '24px',
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    const start = this.add
      .text(SCREEN.width / 2, 340, 'CLICK OR PRESS ENTER TO PLAY', { ...FONT, fontSize: '34px', fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });

    const best = getBoard(this).load()[0];
    const bestText = best ? `Top score: ${best.initials}  ${best.score}` : 'No scores yet. Be the first!';
    this.add.text(SCREEN.width / 2, 430, bestText, { ...FONT, fontSize: '22px' }).setOrigin(0.5);
    this.add
      .text(SCREEN.width / 2, 505, 'L: leaderboard', { ...FONT, fontSize: '16px' })
      .setOrigin(0.5)
      .setAlpha(0.7);

    const keyboard = this.input.keyboard!;
    keyboard.on('keydown', (event: KeyboardEvent) => {
      if (event.key === 'l' || event.key === 'L') this.scene.start('leaderboard');
      else if (event.key === 'Enter' || event.key === ' ') this.scene.start('character');
    });
    this.input.on('pointerdown', () => this.scene.start('character'));
  }
}
