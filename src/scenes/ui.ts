import Phaser from 'phaser';
import { ART, BOOTH, CANVAS, TEXT_RESOLUTION } from '../config';
import { IdleTimer } from '../services/idle';
import { LeaderboardService } from '../services/LeaderboardService';
import { SoundFX } from '../audio/SoundFX';
import { Valley } from '../art/Valley';
import { viewportOffset } from '../art/valleyLayout';

export const SCREEN = { width: CANVAS.width, height: CANVAS.height };

export { TEXT_RESOLUTION };
export const FONT_FAMILY = "'Trebuchet MS', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
export const FONT = { fontFamily: FONT_FAMILY, color: '#ffffff', align: 'center', resolution: TEXT_RESOLUTION };

// Type sizes for 1080p.
export const SIZE = { title: 84, heading: 56, big: 44, body: 34, small: 28, hint: 24 };

export const GOLD = '#ffd60a';
export const ORANGE = '#ff9a4a';
export const CREAM = '#fff1d6';
export const MUTED = '#b9a68f';
export const DANGER = '#ff7a6e';

export const COLOUR = {
  panel: 0x2a1a14, // warm dark brown
  panelEdge: 0xf0b45a, // warm gold border
  cream: 0xfff1d6,
  gold: 0xffd60a,
  orange: 0xe8782a,
  orangeHover: 0xff9a3c,
  rowA: 0x3a251b,
  rowB: 0x30201a,
};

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

export function centerCameraOnDesign(scene: Phaser.Scene): void {
  const apply = () => {
    const viewW = scene.scale.width || SCREEN.width;
    const viewH = scene.scale.height || SCREEN.height;
    const { extraX, extraY } = viewportOffset(viewW, viewH, SCREEN.width, SCREEN.height);
    scene.cameras.main.setScroll(-extraX, -extraY);
  };
  apply();
  scene.scale.on('resize', apply);
  scene.events.once('shutdown', () => scene.scale.off('resize', apply));
}

export function addValleyBackdrop(scene: Phaser.Scene): Valley {
  centerCameraOnDesign(scene);
  const valley = new Valley(scene, 'menu');
  const veil = scene.add
    .rectangle(0, 0, scene.scale.width || SCREEN.width, scene.scale.height || SCREEN.height, ART.menu.veilColour, ART.menu.veilAlpha)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(-1000);

  const resize = () => veil.setSize(scene.scale.width || SCREEN.width, scene.scale.height || SCREEN.height);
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
}

// A rounded, semi-transparent panel with a crisp border. (x, y) is its centre.
export function drawPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  options: PanelOptions = {},
): Phaser.GameObjects.Graphics {
  const { fill = COLOUR.panel, alpha = 0.88, edge = COLOUR.panelEdge, edgeWidth = 4, radius = 28 } = options;
  const g = scene.add.graphics({ x, y });
  paintPanel(g, width, height, fill, alpha, edge, edgeWidth, radius);
  return g;
}

// Redraws a panel in place (used by objects that need to change colour).
export function paintPanel(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  fill: number,
  alpha: number,
  edge: number,
  edgeWidth: number,
  radius: number,
) {
  g.clear();
  g.fillStyle(0x000000, 0.28).fillRoundedRect(-width / 2 + 4, -height / 2 + 10, width, height, radius);
  g.fillStyle(fill, alpha).fillRoundedRect(-width / 2, -height / 2, width, height, radius);
  g.lineStyle(edgeWidth, edge, 1).strokeRoundedRect(-width / 2, -height / 2, width, height, radius);
}

export function addTitle(scene: Phaser.Scene, text: string, y = 90, size: number = SIZE.heading) {
  return scene.add
    .text(SCREEN.width / 2, y, text, { ...FONT, fontSize: `${size}px`, fontStyle: 'bold', color: CREAM })
    .setOrigin(0.5)
    .setStroke('#1b1226', Math.round(size / 8))
    .setShadow(0, Math.round(size / 14), '#000000', 6, false, true);
}

export interface ButtonOptions {
  fontSize?: number;
  fill?: number;
  hover?: number;
  textColor?: string;
}

export interface Button {
  container: Phaser.GameObjects.Container;
  setLabel(label: string): void;
  setFocused(focused: boolean): void;
}

// A rounded pill button that grows a little when the pointer is over it or
// it has keyboard focus.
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
  const { fontSize = SIZE.body, fill = COLOUR.orange, hover = COLOUR.orangeHover, textColor = '#ffffff' } = options;
  const bg = scene.add.graphics();
  const text = scene.add
    .text(0, -2, label, { ...FONT, fontSize: `${fontSize}px`, fontStyle: 'bold', color: textColor })
    .setOrigin(0.5)
    .setStroke('#3a1a08', 6);
  const container = scene.add.container(x, y, [bg, text]).setSize(width, height);

  let hot = false;
  let focused = false;
  const paint = () => {
    const lit = hot || focused;
    bg.clear();
    bg.fillStyle(0x000000, 0.3).fillRoundedRect(-width / 2 + 3, -height / 2 + 8, width, height, height / 2);
    bg.fillStyle(lit ? hover : fill, 1).fillRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    bg.fillStyle(0xffffff, lit ? 0.22 : 0.14).fillRoundedRect(-width / 2 + 10, -height / 2 + 6, width - 20, height / 2 - 6, height / 4);
    bg.lineStyle(5, lit ? 0xffe9a8 : 0xf6c36c, 1).strokeRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    scene.tweens.killTweensOf(container);
    scene.tweens.add({ targets: container, scale: lit ? 1.08 : 1, duration: 110, ease: 'Sine.easeOut' });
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
