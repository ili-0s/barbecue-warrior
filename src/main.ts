import Phaser from 'phaser';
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
  width: 960,
  height: 540,
  backgroundColor: '#1d1411',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, HomeScene, CharacterScene, BrawlerScene, ResultsScene, LeaderboardScene, DuelScene],
});

// While developing, you can type `game` in the browser console to inspect it.
if (import.meta.env.DEV) Object.assign(window, { game });
