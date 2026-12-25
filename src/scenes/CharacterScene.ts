import Phaser from 'phaser';
import { ROSTER } from '../data/roster';
import { BODY_H, BODY_W } from '../art/IngredientArt';
import { bodyTexture } from '../art/textures';
import { FONT, GOLD, SCREEN, addTitle, drawBackdrop, watchIdle } from './ui';

const COLUMNS = 5;
const CARD = { width: 160, height: 150, gapX: 14, gapY: 16, top: 110 };
const LEFT = (SCREEN.width - (COLUMNS * CARD.width + (COLUMNS - 1) * CARD.gapX)) / 2;

// Pick any of the 10 ingredients. The choice is cosmetic: everyone has the same stats.
export class CharacterScene extends Phaser.Scene {
  private selected = 0;
  private frame!: Phaser.GameObjects.Rectangle;
  private nameText!: Phaser.GameObjects.Text;

  constructor() {
    super('character');
  }

  create() {
    this.selected = 0;
    drawBackdrop(this);
    addTitle(this, 'CHOOSE YOUR INGREDIENT', 44, 38);

    ROSTER.forEach((def, index) => {
      const { x, y } = this.cardCentre(index);
      this.add.rectangle(x, y, CARD.width, CARD.height, 0x2b2038).setStrokeStyle(2, 0x4a3b60);
      this.add.ellipse(x, y + 44, 70, 14, 0x000000, 0.35);
      const { scale } = def.look;
      this.add
        .image(x, y + 44, bodyTexture(this, def.id))
        .setOrigin(0.5, 1)
        .setDisplaySize((BODY_W / BODY_H) * 74 * scale, 74 * scale);
      this.add.text(x, y + 56, def.name, { ...FONT, fontSize: '17px', fontStyle: 'bold' }).setOrigin(0.5, 0);
    });

    this.frame = this.add.rectangle(0, 0, CARD.width + 8, CARD.height + 8).setStrokeStyle(5, 0xffd60a);
    this.nameText = this.add
      .text(SCREEN.width / 2, 478, '', { ...FONT, fontSize: '24px', fontStyle: 'bold', color: GOLD })
      .setOrigin(0.5);
    this.add
      .text(SCREEN.width / 2, 515, 'Arrows / WASD: choose      Enter / Click: start      Esc: back', { ...FONT, fontSize: '15px' })
      .setOrigin(0.5)
      .setAlpha(0.75);
    this.select(0);

    this.input.keyboard!.on('keydown', (event: KeyboardEvent) => this.onKey(event.key));
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      const index = this.cardAt(pointer.x, pointer.y);
      if (index === null) return;
      this.select(index);
      this.confirm();
    });
    watchIdle(this, () => this.scene.start('home'));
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
    this.frame.setPosition(x, y);
    this.nameText.setText(ROSTER[this.selected].name);
  }

  private confirm() {
    this.scene.start('brawler', { ingredientId: ROSTER[this.selected].id });
  }

  private cardCentre(index: number) {
    const column = index % COLUMNS;
    const row = Math.floor(index / COLUMNS);
    return {
      x: LEFT + column * (CARD.width + CARD.gapX) + CARD.width / 2,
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
