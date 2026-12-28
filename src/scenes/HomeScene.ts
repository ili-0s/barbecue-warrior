import Phaser from 'phaser';
import { getIngredient } from '../data/roster';
import { BrawlerFighter } from '../entities/BrawlerFighter';
import { Valley } from '../art/Valley';
import { bodyArt, iconTexture, uiTexture } from '../art/textures';
import {
  CREAM,
  FONT,
  GOLD,
  ORANGE,
  SCREEN,
  SIZE,
  addButton,
  centerCameraOnDesign,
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
    centerCameraOnDesign(this);
    const centreX = SCREEN.width / 2;
    this.valley = new Valley(this, 'home');
    const paneer = getIngredient('paneer');
    this.mascot = new BrawlerFighter(this, 1100, 643, paneer.look, {
      health: 1,
      carriesSkewer: true,
      ingredientId: paneer.id,
      bodyArt: bodyArt(this, paneer.id),
      facing: -1,
    });
    for (const id of ['capsicum', 'onion', 'tomato', 'chicken_tikka']) this.mascot.addToSkewer(iconTexture(this, id));

    // Title banner.
    drawPanel(this, centreX, 128, 747, 167, { alpha: 0.82, radius: 35, edgeWidth: 4 });
    drawPanel(this, centreX, 248, 773, 48, { alpha: 0.74, radius: 23, edgeWidth: 2 });
    this.add
      .text(centreX, 99, 'BARBECUE WARRIOR', { ...FONT, fontSize: '69px', fontStyle: 'bold', color: CREAM })
      .setOrigin(0.5)
      .setStroke('#1b1226', 9)
      .setShadow(0, 5, '#000000', 5, false, true);
    this.add
      .text(centreX, 165, 'SKEWER GAUNTLET', { ...FONT, fontSize: `${SIZE.heading - 3}px`, fontStyle: 'bold', color: ORANGE })
      .setOrigin(0.5)
      .setStroke('#1b1226', 5);
    this.add
      .text(centreX, 248, 'Parry the red flash. Beat the ingredients. Fill your skewer in 2 minutes.', {
        ...FONT,
        fontSize: `${SIZE.body - 1}px`,
        color: CREAM,
      })
      .setOrigin(0.5);

    // Menu buttons.
    const sfx = getSfx(this);
    const soundLabel = () => (sfx.muted ? 'SOUND: OFF' : 'SOUND: ON');
    const play = addButton(this, centreX, 347, 360, 75, 'PLAY', () => this.scene.start('character'), { fontSize: SIZE.heading });
    const board = addButton(this, centreX, 439, 360, 64, 'LEADERBOARD', () => this.scene.start('leaderboard'), {
      fontSize: SIZE.big,
      fill: 0x5a3b8a,
      hover: 0x7650b0,
    });
    let soundIcon: Phaser.GameObjects.Image | null = null;
    const sound = addButton(
      this,
      centreX,
      520,
      267,
      55,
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
      soundIcon = this.add.image(95, 0, soundIconKey).setDisplaySize(27, 27);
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
    drawPanel(this, centreX, 595, 520, 41, { alpha: 0.7, radius: 20, edgeWidth: 2 });
    this.add.text(centreX, 595, bestText, { ...FONT, fontSize: `${SIZE.small}px`, fontStyle: 'bold', color: GOLD }).setOrigin(0.5);

    drawPanel(this, centreX, 651, 653, 33, { alpha: 0.62, radius: 17, edgeWidth: 1.5 });
    this.add
      .text(centreX, 651, 'Up / Down: choose     Enter: select     L: leaderboard     M: sound', {
        ...FONT,
        fontSize: `${SIZE.hint}px`,
        color: CREAM,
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
