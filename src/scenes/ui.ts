import Phaser from 'phaser';
import { BOOTH } from '../config';
import { IdleTimer } from '../services/idle';
import { LeaderboardService } from '../services/LeaderboardService';
import { SoundFX } from '../audio/SoundFX';

export const SCREEN = { width: 960, height: 540 };
export const FONT = { fontFamily: 'sans-serif', color: '#ffffff', align: 'center' };
export const GOLD = '#ffd60a';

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

// Dark backdrop shared by the booth screens.
export function drawBackdrop(scene: Phaser.Scene) {
  scene.add.rectangle(0, 0, SCREEN.width, SCREEN.height, 0x15101f).setOrigin(0);
  scene.add.rectangle(0, 380, SCREEN.width, SCREEN.height - 380, 0x3a2a22).setOrigin(0);
  scene.add.rectangle(0, 380, SCREEN.width, 4, 0x5a4234).setOrigin(0);
}

export function addTitle(scene: Phaser.Scene, text: string, y = 40, size = 44) {
  return scene.add.text(SCREEN.width / 2, y, text, { ...FONT, fontSize: `${size}px`, fontStyle: 'bold' }).setOrigin(0.5);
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
