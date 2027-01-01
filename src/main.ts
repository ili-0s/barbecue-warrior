import Phaser from 'phaser';
import { CANVAS, RENDER_SCALE } from './config';
import { DuelScene } from './DuelScene';
import { BootScene } from './scenes/BootScene';
import { BrawlerScene } from './scenes/BrawlerScene';
import { CharacterScene } from './scenes/CharacterScene';
import { HomeScene } from './scenes/HomeScene';
import { LeaderboardScene } from './scenes/LeaderboardScene';
import { ResultsScene } from './scenes/ResultsScene';

// BootScene runs first and picks the screen from the address:
//   (nothing)    Home -> Character -> Brawler -> Results -> Leaderboard
//   ?mode=duel   the original 1v1 duel
//   ?view=board  a live read-only leaderboard for a second monitor

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(CANVAS.width * RENDER_SCALE), // 1920 x 1080 native HD canvas; scenes zoom 1.5x over 1280x720 design units
  height: Math.round(CANVAS.height * RENDER_SCALE),
  backgroundColor: '#050812',
  // Smooth vector-style art, not pixel art: anti-aliased, with sub-pixel positions.
  render: { pixelArt: false, antialias: true, roundPixels: false },
  scale: { mode: Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, HomeScene, CharacterScene, BrawlerScene, ResultsScene, LeaderboardScene, DuelScene],
});

// While developing, you can type `game` in the browser console to inspect it.
if (import.meta.env.DEV) Object.assign(window, { game });
