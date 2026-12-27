import Phaser from 'phaser';
import { ROSTER } from '../data/roster';
import { bodyArt, iconTexture } from '../art/textures';
import { BrawlerFighter } from '../entities/BrawlerFighter';
import {
  COLOUR,
  CREAM,
  FONT,
  GOLD,
  MUTED,
  SCREEN,
  SIZE,
  addButton,
  addTitle,
  addValleyBackdrop,
  drawPanel,
  watchIdle,
} from './ui';

const COLUMNS = 5;
const CARD = { width: 220, height: 250, gapX: 20, gapY: 24, left: 70, top: 190 };
// The fighter stands a little left of the panel centre, so its sword (out front) stays inside the panel.
const PREVIEW = { x: 1560, y: 490, width: 580, height: 640, fighterX: 1520, feetY: 735, scale: 2.2 };

// Pick any of the 10 ingredients. The choice is cosmetic: everyone has the same stats.
export class CharacterScene extends Phaser.Scene {
  private selected = 0;
  private frame!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private preview: BrawlerFighter | null = null;

  constructor() {
    super('character');
  }

  create() {
    this.selected = 0;
    this.preview = null;
    addValleyBackdrop(this);
    addTitle(this, 'CHOOSE YOUR INGREDIENT', 90);

    ROSTER.forEach((def, index) => {
      const { x, y } = this.cardCentre(index);
      drawPanel(this, x, y, CARD.width, CARD.height, { alpha: 0.8, radius: 26, edge: 0x7a5a46, edgeWidth: 3 });
      this.add.ellipse(x, y + 62, 120, 24, 0x000000, 0.35);
      const { scale } = def.look;
      const art = bodyArt(this, def.id);
      const height = 150 * scale;
      this.add
        .image(x, y + 64, art.key)
        .setOrigin(art.originX, art.originY)
        .setDisplaySize((art.width / art.height) * height, height);
      this.add.text(x, y + 100, def.name, { ...FONT, fontSize: `${SIZE.hint + 2}px`, fontStyle: 'bold', color: CREAM }).setOrigin(0.5);
    });

    this.frame = this.add.graphics().setDepth(5);

    // The big preview: the chosen ingredient with its fencing sword and a stacked shoulder skewer.
    drawPanel(this, PREVIEW.x, PREVIEW.y, PREVIEW.width, PREVIEW.height, { alpha: 0.82, radius: 36, edgeWidth: 5 });
    this.add.ellipse(PREVIEW.fighterX, PREVIEW.feetY, 260, 40, 0x000000, 0.35);
    this.nameText = this.add
      .text(PREVIEW.x, PREVIEW.y - PREVIEW.height / 2 + 56, '', { ...FONT, fontSize: `${SIZE.big}px`, fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5)
      .setStroke('#1b1226', 8);

    addButton(this, PREVIEW.x, 890, 440, 100, 'START', () => this.confirm(), { fontSize: SIZE.heading - 8 });

    drawPanel(this, SCREEN.width / 2, 1020, 1380, 56, { alpha: 0.6, radius: 28, edgeWidth: 2 });
    this.add
      .text(SCREEN.width / 2, 1020, 'Arrows / WASD or mouse: choose     Enter / Click: start     Esc: back', {
        ...FONT,
        fontSize: `${SIZE.hint}px`,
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
    this.preview?.animate(Math.min(delta, 50));
  }

  private onKey(key: string) {
    const rows = Math.ceil(ROSTER.length / COLUMNS);
    const column = this.selected % COLUMNS;
    const row = Math.floor(this.selected / COLUMNS);
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        this.select(row * COLUMNS + ((column + COLUMNS - 1) % COLUMNS));
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        this.select(row * COLUMNS + ((column + 1) % COLUMNS));
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        this.select(((row + rows - 1) % rows) * COLUMNS + column);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        this.select(((row + 1) % rows) * COLUMNS + column);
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
    this.selected = Phaser.Math.Clamp(index, 0, ROSTER.length - 1);
    const { x, y } = this.cardCentre(this.selected);
    const w = CARD.width + 14;
    const h = CARD.height + 14;
    this.frame
      .clear()
      .lineStyle(8, COLOUR.gold, 1)
      .strokeRoundedRect(x - w / 2, y - h / 2, w, h, 32)
      .lineStyle(3, 0xffffff, 0.35)
      .strokeRoundedRect(x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 26);
    this.nameText.setText(ROSTER[this.selected].name);
    this.showPreview();
  }

  // Rebuilds the big preview character for the selected ingredient.
  private showPreview() {
    this.preview?.destroy();
    const def = ROSTER[this.selected];
    const fighter = new BrawlerFighter(this, PREVIEW.fighterX, PREVIEW.feetY, def.look, {
      health: 1,
      carriesSkewer: true,
      ingredientId: def.id,
      bodyArt: bodyArt(this, def.id),
      worldScale: PREVIEW.scale,
    });
    // A few collected ingredients, to show how they stack on the skewer.
    ROSTER.filter((other) => other.id !== def.id)
      .slice(0, 5)
      .forEach((other) => fighter.addToSkewer(iconTexture(this, other.id)));
    this.preview = fighter;
  }

  private confirm() {
    this.scene.start('brawler', { ingredientId: ROSTER[this.selected].id });
  }

  private cardCentre(index: number) {
    const column = index % COLUMNS;
    const row = Math.floor(index / COLUMNS);
    return {
      x: CARD.left + column * (CARD.width + CARD.gapX) + CARD.width / 2,
      y: CARD.top + row * (CARD.height + CARD.gapY) + CARD.height / 2,
    };
  }

  private cardAt(px: number, py: number): number | null {
    for (let index = 0; index < ROSTER.length; index++) {
      const { x, y } = this.cardCentre(index);
      if (Math.abs(px - x) <= CARD.width / 2 && Math.abs(py - y) <= CARD.height / 2) return index;
    }
    return null;
  }
}
