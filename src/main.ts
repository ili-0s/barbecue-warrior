import Phaser from 'phaser';
import { DuelScene } from './DuelScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#1d1411',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [DuelScene],
});

// While developing, you can type `game` in the browser console to inspect it.
if (import.meta.env.DEV) Object.assign(window, { game });
