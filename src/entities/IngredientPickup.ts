import Phaser from 'phaser';
import { BRAWLER, WORLD_SCALE } from '../config';
import { fitIcon } from '../art/textures';
import { pickupPhase } from '../combat/rules';
import type { IngredientDef } from '../data/roster';

// The ingredient a beaten enemy drops on the floor. Walk over it to thread it
// onto your skewer. It blinks after 3.5 seconds and is gone after 5.
export class IngredientPickup {
  readonly x: number;
  readonly y: number;
  readonly ingredient: IngredientDef;

  private ageMs = 0;
  private readonly sprite: Phaser.GameObjects.Container;
  private readonly glow: Phaser.GameObjects.Arc;
  private readonly chunk: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number, ingredient: IngredientDef, iconKey: string) {
    this.x = x;
    this.y = y;
    this.ingredient = ingredient;

    const shadow = scene.add.ellipse(0, 0, 40, 10, 0x000000, 0.35);
    this.glow = scene.add.circle(0, -16, 26, 0xffe08a, 0.35);
    this.chunk = fitIcon(scene.add.image(0, -16, iconKey), 30);

    // Depth works as it does for fighters: lower on the screen is in front.
    this.sprite = scene.add.container(x, y, [shadow, this.glow, this.chunk]).setDepth(y - 1).setScale(WORLD_SCALE);
  }

  // Call once per frame. Returns false once the pickup has vanished.
  update(deltaMs: number): boolean {
    this.ageMs += deltaMs;
    const phase = pickupPhase(this.ageMs, BRAWLER.pickupBlinkMs, BRAWLER.pickupDespawnMs);

    if (phase === 'gone') {
      this.destroy();
      return false;
    }

    this.chunk.y = -16 + Math.sin(this.ageMs / 160) * 3;
    this.glow.setAlpha(0.3 + 0.15 * Math.sin(this.ageMs / 110));
    this.sprite.setVisible(phase === 'fresh' || Math.floor(this.ageMs / 110) % 2 === 0);
    return true;
  }

  // True when a fighter standing at this point is on top of the pickup.
  isTouching(point: { x: number; y: number }): boolean {
    return (
      Math.abs(point.x - this.x) <= BRAWLER.pickupRadiusX && Math.abs(point.y - this.y) <= BRAWLER.pickupRadiusY
    );
  }

  destroy() {
    this.sprite.destroy();
  }
}
