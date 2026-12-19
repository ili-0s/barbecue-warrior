import Phaser from 'phaser';
import { DuelScene } from './DuelScene';
import { BrawlerScene } from './scenes/BrawlerScene';

// The game opens on the side-scrolling brawler. Add ?mode=duel to the address
// to play the original 1v1 duel instead. Phaser starts the first scene listed.
const duelMode = new URLSearchParams(window.location.search).get('mode') === 'duel';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#1d1411',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: duelMode ? [DuelScene, BrawlerScene] : [BrawlerScene, DuelScene],
});

// While developing, you can type `game` in the browser console to inspect it.
if (import.meta.env.DEV) Object.assign(window, { game });
