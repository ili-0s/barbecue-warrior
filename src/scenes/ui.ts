import Phaser from 'phaser';
import { ART, BOOTH, CANVAS, RENDER_SCALE, TEXT_RESOLUTION } from '../config';
import type { SkillGrade } from '../combat/scoring';
import { IdleTimer } from '../services/idle';
import { LeaderboardService } from '../services/LeaderboardService';
import { SoundFX } from '../audio/SoundFX';
import { Valley } from '../art/Valley';
import { viewportOffset } from '../art/valleyLayout';

export const SCREEN = { width: CANVAS.width, height: CANVAS.height };

export { TEXT_RESOLUTION };
export const FONT_FAMILY = "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
export const FONT = { fontFamily: FONT_FAMILY, color: '#f8fafc', align: 'center', resolution: TEXT_RESOLUTION };

// Type sizes for 720p.
export const SIZE = { title: 54, heading: 36, big: 28, body: 21, small: 17, hint: 15 };

export const GOLD = '#fbbf24';
export const ORANGE = '#f97316';
export const CYAN = '#38bdf8';
export const CREAM = '#f1f5f9';
export const MUTED = '#94a3b8';
export const DANGER = '#f87171';

export const COLOUR = {
  panel: 0x0b101b, // deep obsidian glass
  panelSoft: 0x111827,
  panelEdge: 0x2b3b52, // metallic slate rim
  cream: 0xf1f5f9,
  gold: 0xfbbf24,
  orange: 0x99231b, // dark forged crimson-ember CTA
  orangeHover: 0xc23321,
  secondary: 0x131b2b, // dark tactical glass button
  secondaryHover: 0x1d2940,
  rowA: 0x111827,
  rowB: 0x0d1320,
};

export function gradeColor(grade: SkillGrade): string {
  switch (grade) {
    case 'S+':
      return '#fbbf24';
    case 'S':
      return '#f97316';
    case 'A':
      return '#38bdf8';
    case 'B':
      return '#4ade80';
    case 'C':
      return '#cbd5e1';
    default:
      return '#94a3b8';
  }
}

// One leaderboard for the whole game, created by BootScene.
export function getBoard(scene: Phaser.Scene): LeaderboardService {
  return scene.registry.get('leaderboard') as LeaderboardService;
}

// One sound maker for the whole game, so the mute choice and the audio
// context survive scene changes.
export function getSfx(scene: Phaser.Scene): SoundFX {
  let sfx = scene.registry.get('sfx') as SoundFX | undefined;
  if (!sfx) {
    sfx = new SoundFX();
    scene.registry.set('sfx', sfx);
  }
  return sfx;
}

export function logicalViewport(scene: Phaser.Scene): { width: number; height: number } {
  return {
    width: (scene.scale.width || SCREEN.width * RENDER_SCALE) / RENDER_SCALE,
    height: (scene.scale.height || SCREEN.height * RENDER_SCALE) / RENDER_SCALE,
  };
}

export function centerCameraOnDesign(scene: Phaser.Scene): void {
  const apply = () => {
    const { width: viewW, height: viewH } = logicalViewport(scene);
    const { extraX, extraY } = viewportOffset(viewW, viewH, SCREEN.width, SCREEN.height);
    scene.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE).setScroll(-extraX, -extraY);
  };
  apply();
  scene.scale.on('resize', apply);
  scene.events.once('shutdown', () => scene.scale.off('resize', apply));
}

export function addValleyBackdrop(scene: Phaser.Scene): Valley {
  centerCameraOnDesign(scene);
  const valley = new Valley(scene, 'menu');
  const initial = logicalViewport(scene);
  const veil = scene.add
    .rectangle(0, 0, initial.width, initial.height, ART.menu.veilColour, ART.menu.veilAlpha)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(-1000);

  const resize = () => {
    const next = logicalViewport(scene);
    veil.setSize(next.width, next.height);
  };
  const update = (_time: number, delta: number) => valley.update(0, Math.min(delta, 50));
  scene.scale.on('resize', resize);
  scene.events.on('update', update);
  scene.events.once('shutdown', () => {
    scene.scale.off('resize', resize);
    scene.events.off('update', update);
  });
  return valley;
}

export interface PanelOptions {
  fill?: number;
  alpha?: number;
  edge?: number;
  edgeWidth?: number;
  radius?: number;
  accentTop?: number;
}

// Dark modern glassmorphic panel with crisp hairline rim and subtle top glint.
export function drawPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  options: PanelOptions = {},
): Phaser.GameObjects.Graphics {
  const { fill = COLOUR.panel, alpha = 0.9, edge = COLOUR.panelEdge, edgeWidth = 1.8, radius = 12, accentTop } = options;
  const g = scene.add.graphics({ x, y });
  paintPanel(g, width, height, fill, alpha, edge, edgeWidth, radius, accentTop);
  return g;
}

export function paintPanel(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  fill: number,
  alpha: number,
  edge: number,
  edgeWidth: number,
  radius: number,
  accentTop?: number,
) {
  g.clear();
  g.fillStyle(0x000000, 0.48).fillRoundedRect(-width / 2 + 2, -height / 2 + 6, width, height, radius);
  g.fillStyle(fill, alpha).fillRoundedRect(-width / 2, -height / 2, width, height, radius);
  g.fillStyle(0xffffff, 0.05).fillRoundedRect(-width / 2 + 2, -height / 2 + 2, width - 4, Math.min(height * 0.38, 26), Math.max(radius - 2, 4));
  if (accentTop !== undefined) {
    g.fillStyle(accentTop, 0.95).fillRect(-width / 2 + radius, -height / 2, width - radius * 2, 3);
  }
  g.lineStyle(edgeWidth, edge, 0.95).strokeRoundedRect(-width / 2, -height / 2, width, height, radius);
}

export function addTitle(scene: Phaser.Scene, text: string, y = 56, size: number = SIZE.heading) {
  return scene.add
    .text(SCREEN.width / 2, y, text, { ...FONT, fontSize: `${size}px`, fontStyle: 'bold', color: CREAM })
    .setOrigin(0.5)
    .setStroke('#050812', Math.max(3, Math.round(size / 12)))
    .setShadow(0, 4, '#000000', 8, false, true);
}

export interface ButtonOptions {
  fontSize?: number;
  fill?: number;
  hover?: number;
  edge?: number;
  hoverEdge?: number;
  accent?: number;
  textColor?: string;
  variant?: 'primary' | 'secondary';
  radius?: number;
}

export interface Button {
  container: Phaser.GameObjects.Container;
  setLabel(label: string): void;
  setFocused(focused: boolean): void;
}

// Sleek dark modern tactical button with glowing focus border and left accent bar.
export function addButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  onClick: () => void,
  options: ButtonOptions = {},
): Button {
  const variant = options.variant ?? 'primary';
  const isPrimary = variant === 'primary';
  const {
    fontSize = SIZE.body,
    fill = isPrimary ? COLOUR.orange : COLOUR.secondary,
    hover = isPrimary ? COLOUR.orangeHover : COLOUR.secondaryHover,
    edge = isPrimary ? 0xfb923c : 0x334155,
    hoverEdge = isPrimary ? 0xfde047 : 0xf97316,
    accent = isPrimary ? 0xfef08a : 0xf97316,
    textColor = '#f8fafc',
    radius = 10,
  } = options;

  const bg = scene.add.graphics();
  const text = scene.add
    .text(0, 0, label, { ...FONT, fontSize: `${fontSize}px`, fontStyle: 'bold', color: textColor })
    .setOrigin(0.5)
    .setShadow(0, 2, '#000000', 4, false, true);
  const container = scene.add.container(x, y, [bg, text]).setSize(width, height);

  let hot = false;
  let focused = false;
  const paint = () => {
    const lit = hot || focused;
    bg.clear();
    if (lit) {
      bg.fillStyle(hoverEdge, isPrimary ? 0.2 : 0.14).fillRoundedRect(-width / 2 - 4, -height / 2 - 4, width + 8, height + 8, radius + 3);
    }
    bg.fillStyle(0x000000, 0.5).fillRoundedRect(-width / 2 + 2, -height / 2 + 5, width, height, radius);
    bg.fillStyle(lit ? hover : fill, isPrimary ? 0.96 : 0.92).fillRoundedRect(-width / 2, -height / 2, width, height, radius);
    // Subtle top sheen
    bg.fillStyle(0xffffff, lit ? 0.11 : 0.06).fillRoundedRect(-width / 2 + 2, -height / 2 + 2, width - 4, height * 0.42, Math.max(radius - 2, 4));
    // Crisp left tactical accent stripe
    bg.fillStyle(lit ? hoverEdge : accent, lit ? 1 : isPrimary ? 0.7 : 0.45).fillRoundedRect(-width / 2 + 5, -height / 2 + 9, 4, height - 18, 2);
    bg.lineStyle(lit ? 2.2 : 1.5, lit ? hoverEdge : edge, lit ? 1 : 0.85).strokeRoundedRect(-width / 2, -height / 2, width, height, radius);

    scene.tweens.killTweensOf(container);
    scene.tweens.add({ targets: container, scale: lit ? 1.035 : 1, duration: 100, ease: 'Sine.easeOut' });
  };
  paint();

  container.setInteractive({ useHandCursor: true });
  container.on('pointerover', () => {
    hot = true;
    paint();
  });
  container.on('pointerout', () => {
    hot = false;
    paint();
  });
  container.on('pointerup', onClick);

  return {
    container,
    setLabel: (next) => text.setText(next),
    setFocused: (next) => {
      focused = next;
      paint();
    },
  };
}

// After the idle limit with no key or click, calls onIdle (normally "go Home").
// Any key press or click restarts the countdown.
export function watchIdle(scene: Phaser.Scene, onIdle: () => void, limitMs = BOOTH.idleResetMs): IdleTimer {
  const timer = new IdleTimer(limitMs);
  const touch = () => timer.touch();
  const update = (_time: number, delta: number) => {
    if (timer.tick(delta)) onIdle();
  };

  scene.input.on('pointerdown', touch);
  scene.input.on('pointermove', touch);
  scene.input.keyboard?.on('keydown', touch);
  scene.events.on('update', update);
  scene.events.once('shutdown', () => scene.events.off('update', update));
  return timer;
}
