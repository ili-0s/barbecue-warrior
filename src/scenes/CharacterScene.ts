import Phaser from 'phaser';
import { WARRIORS } from '../data/warriors';
import { iconTexture, warriorBodyArt } from '../art/textures';
import { BrawlerFighter } from '../entities/BrawlerFighter';
import {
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
  watchIdle,
} from './ui';

const CARD = { width: 420, height: 420, y: 342, leftX: 400, rightX: 880 };

// Choose between Male and Female human camping warriors. Stats are identical.
export class CharacterScene extends Phaser.Scene {
  private selected = 0;
  private frame!: Phaser.GameObjects.Graphics;
  private previews: BrawlerFighter[] = [];
  private statusTexts: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('character');
  }

  create() {
    this.selected = 0;
    this.previews = [];
    this.statusTexts = [];
    addValleyBackdrop(this);
    addTitle(this, 'CHOOSE YOUR WARRIOR', 58, 42);
    this.add
      .text(SCREEN.width / 2, 100, 'Camping gear · Forged katana · Identical combat stats', {
        ...FONT,
        fontSize: `${SIZE.small}px`,
        color: MUTED,
      })
      .setOrigin(0.5);

    const cardXs = [CARD.leftX, CARD.rightX];
    const trophyIds = ['capsicum', 'tomato', 'chicken_tikka', 'green_chilli'];

    WARRIORS.forEach((warrior, index) => {
      const x = cardXs[index];
      const y = CARD.y;
      drawPanel(this, x, y, CARD.width, CARD.height, {
        alpha: 0.9,
        radius: 14,
        edge: 0x2a3b52,
        edgeWidth: 2,
        accentTop: index === 0 ? 0x38bdf8 : 0xf97316,
      });

      this.add.text(x, y - 178, warrior.role, { ...FONT, fontSize: '14px', fontStyle: 'bold', color: index === 0 ? CYAN : ORANGE }).setOrigin(0.5);
      this.add.text(x, y - 144, warrior.name, { ...FONT, fontSize: '34px', fontStyle: 'bold', color: CREAM }).setOrigin(0.5);

      // Ground spotlight under live warrior preview.
      this.add.ellipse(x - 16, y + 114, 168, 28, 0x000000, 0.55);
      this.add.ellipse(x - 16, y + 114, 134, 18, index === 0 ? 0x38bdf8 : 0xf97316, 0.14);

      const fighter = new BrawlerFighter(this, x - 16, y + 112, warrior.look, {
        health: 1,
        carriesSkewer: true,
        isWarrior: true,
        ingredientId: warrior.id,
        bodyArt: warriorBodyArt(this, warrior.id),
        worldScale: 1.5,
      });
      trophyIds.forEach((id) => fighter.addToSkewer(iconTexture(this, id)));
      this.previews.push(fighter);

      this.add.text(x, y + 148, warrior.gear, { ...FONT, fontSize: '15px', color: MUTED }).setOrigin(0.5);
      const status = this.add.text(x, y + 180, '', { ...FONT, fontSize: '15px', fontStyle: 'bold', color: GOLD }).setOrigin(0.5);
      this.statusTexts.push(status);
    });

    this.frame = this.add.graphics().setDepth(10);

    addButton(this, SCREEN.width / 2, 608, 360, 62, 'ENTER THE JUNGLE', () => this.confirm(), {
      fontSize: 24,
      variant: 'primary',
    });

    drawPanel(this, SCREEN.width / 2, 678, 760, 34, { alpha: 0.8, radius: 8, edge: 0x243247, edgeWidth: 1.2 });
    this.add
      .text(SCREEN.width / 2, 678, 'LEFT / RIGHT OR MOUSE: SELECT     ENTER / CLICK: START     ESC: BACK', {
        ...FONT,
        fontSize: `${SIZE.hint - 1}px`,
        color: MUTED,
      })
      .setOrigin(0.5);

    this.select(0);

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => this.onKey(event.key));
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const index = this.cardAt(pointer.worldX, pointer.worldY);
      if (index !== null && index !== this.selected) this.select(index);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const index = this.cardAt(pointer.worldX, pointer.worldY);
      if (index === null) return;
      this.select(index);
      this.confirm();
    });
    watchIdle(this, () => this.scene.start('home'));
  }

  update(_time: number, delta: number) {
    const frame = Math.min(delta, 50);
    for (const fighter of this.previews) fighter.animate(frame);
  }

  private onKey(key: string) {
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.select((this.selected + 1) % WARRIORS.length);
        break;
      case 'Enter':
      case ' ':
        this.confirm();
        break;
      case 'Escape':
        this.scene.start('home');
        break;
    }
  }

  private select(index: number) {
    this.selected = Phaser.Math.Clamp(index, 0, WARRIORS.length - 1);
    const x = this.selected === 0 ? CARD.leftX : CARD.rightX;
    const w = CARD.width + 10;
    const h = CARD.height + 10;
    this.frame
      .clear()
      .lineStyle(3.5, 0xf97316, 1)
      .strokeRoundedRect(x - w / 2, CARD.y - h / 2, w, h, 17)
      .lineStyle(1.5, 0xfef08a, 0.45)
      .strokeRoundedRect(x - w / 2 + 4, CARD.y - h / 2 + 4, w - 8, h - 8, 14);

    this.statusTexts.forEach((txt, i) => {
      txt.setText(i === this.selected ? '● SELECTED' : 'CLICK TO SELECT').setColor(i === this.selected ? GOLD : MUTED);
    });
  }

  private confirm() {
    this.scene.start('brawler', { warriorId: WARRIORS[this.selected].id });
  }

  private cardAt(px: number, py: number): number | null {
    const xs = [CARD.leftX, CARD.rightX];
    for (let i = 0; i < xs.length; i++) {
      if (Math.abs(px - xs[i]) <= CARD.width / 2 && Math.abs(py - CARD.y) <= CARD.height / 2) return i;
    }
    return null;
  }
}
