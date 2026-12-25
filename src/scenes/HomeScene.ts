import Phaser from 'phaser';
import { getIngredient } from '../data/roster';
import { BrawlerFighter } from '../entities/BrawlerFighter';
import { Valley } from '../art/Valley';
import { bodyArt, iconTexture, uiTexture } from '../art/textures';
import {
  CREAM,
  FONT,
  GOLD,
  MUTED,
  ORANGE,
  SCREEN,
  SIZE,
  addButton,
  drawPanel,
  getBoard,
  getSfx,
  type Button,
} from './ui';

export class HomeScene extends Phaser.Scene {
  private buttons: Button[] = [];
  private focus = 0;
  private valley!: Valley;
  private mascot!: BrawlerFighter;

  constructor() {
    super('home');
  }

  create() {
    const centreX = SCREEN.width / 2;
    this.valley = new Valley(this, 'home');
    const paneer = getIngredient('paneer');
    this.mascot = new BrawlerFighter(this, 1690, 1000, paneer.look, {
      health: 1,
      carriesSkewer: true,
      ingredientId: paneer.id,
      bodyArt: bodyArt(this, paneer.id),
      facing: -1,
    });
    for (const id of ['capsicum', 'onion', 'tomato', 'chicken_tikka']) this.mascot.addToSkewer(iconTexture(this, id));

    // Title banner.
    drawPanel(this, centreX, 215, 1180, 290, { alpha: 0.8, radius: 56, edgeWidth: 6 });
    drawPanel(this, centreX, 420, 1260, 78, { alpha: 0.72, radius: 34, edgeWidth: 3 });
    this.add
      .text(centreX, 168, 'BARBECUE WARRIOR', { ...FONT, fontSize: '112px', fontStyle: 'bold', color: CREAM })
      .setOrigin(0.5)
      .setStroke('#1b1226', 14)
      .setShadow(0, 8, '#000000', 8, false, true);
    this.add
      .text(centreX, 276, 'SKEWER GAUNTLET', { ...FONT, fontSize: `${SIZE.heading}px`, fontStyle: 'bold', color: ORANGE })
      .setOrigin(0.5)
      .setStroke('#1b1226', 8);
    this.add
      .text(centreX, 420, 'Parry the red flash. Beat the ingredients. Fill your skewer in 2 minutes.', {
        ...FONT,
        fontSize: `${SIZE.body}px`,
        color: CREAM,
      })
      .setOrigin(0.5);

    // Menu buttons.
    const sfx = getSfx(this);
    const soundLabel = () => (sfx.muted ? 'SOUND: OFF' : 'SOUND: ON');
    const play = addButton(this, centreX, 580, 560, 120, 'PLAY', () => this.scene.start('character'), { fontSize: SIZE.heading });
    const board = addButton(this, centreX, 730, 560, 100, 'LEADERBOARD', () => this.scene.start('leaderboard'), {
      fontSize: SIZE.big,
      fill: 0x5a3b8a,
      hover: 0x7650b0,
    });
    let soundIcon: Phaser.GameObjects.Image | null = null;
    const sound = addButton(
      this,
      centreX,
      860,
      400,
      84,
      soundLabel(),
      () => {
        sfx.unlock();
        sfx.toggleMute();
        sound.setLabel(soundLabel());
        const key = uiTexture(this, sfx.muted ? 'sound_off' : 'sound_on');
        if (key) soundIcon?.setTexture(key);
      },
      { fontSize: SIZE.body, fill: 0x3f6b5a, hover: 0x56917a },
    );
    const soundIconKey = uiTexture(this, sfx.muted ? 'sound_off' : 'sound_on');
    if (soundIconKey) {
      soundIcon = this.add.image(142, 0, soundIconKey).setDisplaySize(42, 42);
      sound.container.add(soundIcon);
    }
    this.buttons = [play, board, sound];
    this.focus = 0;
    this.buttons[0].setFocused(true);
    const actions = [
      () => this.scene.start('character'),
      () => this.scene.start('leaderboard'),
      () => {
        sfx.unlock();
        sfx.toggleMute();
        sound.setLabel(soundLabel());
        const key = uiTexture(this, sfx.muted ? 'sound_off' : 'sound_on');
        if (key) soundIcon?.setTexture(key);
      },
    ];

    const best = getBoard(this).load()[0];
    const bestText = best ? `Top score: ${best.name}  ${best.score}` : 'No scores yet. Be the first!';
    drawPanel(this, centreX, 960, 820, 64, { alpha: 0.64, radius: 30, edgeWidth: 3 });
    this.add.text(centreX, 960, bestText, { ...FONT, fontSize: `${SIZE.small}px`, fontStyle: 'bold', color: GOLD }).setOrigin(0.5);

    drawPanel(this, centreX, 1030, 1000, 50, { alpha: 0.55, radius: 25, edgeWidth: 2 });
    this.add
      .text(centreX, 1030, 'Up / Down: choose     Enter: select     L: leaderboard     M: sound', {
        ...FONT,
        fontSize: `${SIZE.hint}px`,
        color: MUTED,
      })
      .setOrigin(0.5);

    const moveFocus = (step: number) => {
      this.buttons[this.focus].setFocused(false);
      this.focus = (this.focus + step + this.buttons.length) % this.buttons.length;
      this.buttons[this.focus].setFocused(true);
    };
    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => {
      switch (event.key) {
        case 'l':
        case 'L':
          this.scene.start('leaderboard');
          break;
        case 'm':
        case 'M':
          actions[2]();
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
          moveFocus(-1);
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          moveFocus(1);
          break;
        case 'Enter':
        case ' ':
          actions[this.focus]();
          break;
      }
    });
  }

  update(_time: number, delta: number) {
    const frame = Math.min(delta, 50);
    this.valley.update(0, frame);
    this.mascot.animate(frame);
  }
}
