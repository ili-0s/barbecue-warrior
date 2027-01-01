import Phaser from 'phaser';
import { getWarrior } from '../data/warriors';
import { formatPoints } from '../combat/scoring';
import { BrawlerFighter } from '../entities/BrawlerFighter';
import { Valley } from '../art/Valley';
import { iconTexture, uiTexture, warriorBodyArt } from '../art/textures';
import {
  CREAM,
  FONT,
  GOLD,
  MUTED,
  ORANGE,
  SCREEN,
  SIZE,
  addButton,
  centerCameraOnDesign,
  drawPanel,
  getBoard,
  getSfx,
  gradeColor,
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
    this.valley = new Valley(this, 'home');

    // Human camping warrior standing watch beside the campfire & camper van with katana drawn.
    const ranger = getWarrior('male');
    this.mascot = new BrawlerFighter(this, 760, 644, ranger.look, {
      health: 1,
      carriesSkewer: true,
      isWarrior: true,
      ingredientId: ranger.id,
      bodyArt: warriorBodyArt(this, ranger.id),
      facing: -1,
    });
    for (const id of ['capsicum', 'tomato', 'chicken_tikka', 'green_chilli']) {
      this.mascot.addToSkewer(iconTexture(this, id));
    }

    const menuX = 360;

    // Dark modern title header lockup.
    drawPanel(this, menuX, 152, 590, 186, { alpha: 0.88, radius: 14, edge: 0x29384f, edgeWidth: 1.8, accentTop: 0xea580c });
    this.add
      .text(menuX, 94, 'NIGHT JUNGLE EXPEDITION', { ...FONT, fontSize: '14px', fontStyle: 'bold', color: ORANGE })
      .setOrigin(0.5);
    this.add
      .text(menuX, 140, 'BARBECUE WARRIOR', { ...FONT, fontSize: '50px', fontStyle: 'bold', color: CREAM })
      .setOrigin(0.5)
      .setShadow(0, 4, '#000000', 8, false, true);
    this.add.rectangle(menuX, 178, 220, 2, 0xf97316, 0.85);
    this.add
      .text(menuX, 206, 'Parry crimson strikes. Chain your katana streak. Survive 2 minutes.', {
        ...FONT,
        fontSize: '16px',
        color: MUTED,
      })
      .setOrigin(0.5);

    // Sleek dark modern button stack.
    const sfx = getSfx(this);
    const soundLabel = () => (sfx.muted ? 'AUDIO: MUTED' : 'AUDIO: ACTIVE');
    const play = addButton(this, menuX, 314, 380, 66, 'START HUNT', () => this.scene.start('character'), {
      fontSize: 28,
      variant: 'primary',
    });
    const board = addButton(this, menuX, 396, 380, 56, 'LEADERBOARD', () => this.scene.start('leaderboard'), {
      fontSize: 22,
      variant: 'secondary',
      accent: 0x38bdf8,
      hoverEdge: 0x38bdf8,
    });
    let soundIcon: Phaser.GameObjects.Image | null = null;
    const toggleAudio = () => {
      sfx.unlock();
      sfx.toggleMute();
      sound.setLabel(soundLabel());
      const key = uiTexture(this, sfx.muted ? 'sound_off' : 'sound_on');
      if (key) soundIcon?.setTexture(key);
    };
    const sound = addButton(this, menuX, 468, 380, 50, soundLabel(), toggleAudio, {
      fontSize: 18,
      variant: 'secondary',
      accent: 0x64748b,
      hoverEdge: 0xf97316,
    });
    const soundIconKey = uiTexture(this, sfx.muted ? 'sound_off' : 'sound_on');
    if (soundIconKey) {
      soundIcon = this.add.image(154, 0, soundIconKey).setDisplaySize(24, 24);
      sound.container.add(soundIcon);
    }

    this.buttons = [play, board, sound];
    this.focus = 0;
    this.buttons[0].setFocused(true);
    const actions = [() => this.scene.start('character'), () => this.scene.start('leaderboard'), toggleAudio];

    // Top score skill card.
    const best = getBoard(this).load()[0];
    drawPanel(this, menuX, 558, 380, 62, { alpha: 0.86, radius: 10, edge: 0x26354a, edgeWidth: 1.5 });
    if (best) {
      this.add.text(menuX - 168, 546, 'HIGHEST SKILL RANK', { ...FONT, fontSize: '12px', fontStyle: 'bold', color: MUTED }).setOrigin(0, 0.5);
      this.add
        .text(menuX - 168, 570, `${best.name}   ·   ${formatPoints(best.score)} PTS`, {
          ...FONT,
          fontSize: '18px',
          fontStyle: 'bold',
          color: CREAM,
        })
        .setOrigin(0, 0.5);
      this.add
        .text(menuX + 166, 558, best.grade, {
          ...FONT,
          fontSize: '28px',
          fontStyle: 'bold',
          color: gradeColor(best.grade),
        })
        .setOrigin(1, 0.5);
    } else {
      this.add.text(menuX, 558, 'NO HUNTERS RANKED YET — CLAIM #1', { ...FONT, fontSize: '15px', fontStyle: 'bold', color: GOLD }).setOrigin(0.5);
    }

    // Bottom compact dark hint strip.
    drawPanel(this, SCREEN.width / 2, 678, 720, 34, { alpha: 0.8, radius: 8, edge: 0x243247, edgeWidth: 1.2 });
    this.add
      .text(SCREEN.width / 2, 678, 'UP / DOWN: NAVIGATE     ENTER: SELECT     L: LEADERBOARD     M: AUDIO', {
        ...FONT,
        fontSize: `${SIZE.hint - 1}px`,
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
