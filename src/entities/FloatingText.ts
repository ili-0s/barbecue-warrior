import Phaser from 'phaser';
import { FEEL, TEXT_RESOLUTION } from '../config';
import { floatLook } from '../combat/feel';

interface Label {
  text: Phaser.GameObjects.Text;
  ageMs: number;
  startY: number;
  active: boolean;
}

// Short labels that pop up over the action: "PARRY! 210ms", "+1 PANEER".
// A fixed pool is made once. Showing a label reuses a free slot, so nothing
// is created while the game runs.
export class FloatingTextPool {
  private readonly labels: Label[] = [];

  constructor(scene: Phaser.Scene, depth: number) {
    for (let i = 0; i < FEEL.floatText.poolSize; i++) {
      const text = scene.add
        .text(0, 0, '', {
          fontFamily: "'Trebuchet MS', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
          fontSize: `${FEEL.floatText.fontSize}px`,
          fontStyle: 'bold',
          color: '#ffffff',
          align: 'center',
          resolution: TEXT_RESOLUTION,
        })
        .setOrigin(0.5)
        .setStroke('#1b1226', 12)
        .setDepth(depth)
        .setVisible(false);
      this.labels.push({ text, ageMs: 0, startY: 0, active: false });
    }
  }

  // Shows a label at a world position. Labels already near that spot are
  // nudged up so two messages at once do not overlap.
  show(x: number, y: number, message: string, colour = '#ffffff') {
    let slot = this.labels.find((label) => !label.active);
    if (!slot) slot = this.oldest();

    let lift = 0;
    for (const other of this.labels) {
      if (other === slot || !other.active) continue;
      if (Math.abs(other.text.x - x) < FEEL.floatText.stackRadiusPx && Math.abs(other.startY - (y - lift)) < FEEL.floatText.stackGapPx) {
        lift += FEEL.floatText.stackGapPx;
      }
    }

    slot.active = true;
    slot.ageMs = 0;
    slot.startY = y - lift;
    slot.text.setText(message).setColor(colour).setPosition(x, slot.startY).setAlpha(1).setScale(0.6).setVisible(true);
  }

  update(dtMs: number) {
    const cfg = FEEL.floatText;
    for (const label of this.labels) {
      if (!label.active) continue;
      label.ageMs += dtMs;
      if (label.ageMs >= cfg.lifeMs) {
        label.active = false;
        label.text.setVisible(false);
        continue;
      }
      const look = floatLook(label.ageMs, cfg.lifeMs, cfg.risePx, cfg.popMs, cfg.fadeMs);
      label.text.setY(label.startY - look.rise).setAlpha(look.alpha).setScale(look.scale);
    }
  }

  private oldest(): Label {
    let oldest = this.labels[0];
    for (const label of this.labels) if (label.ageMs > oldest.ageMs) oldest = label;
    return oldest;
  }
}
