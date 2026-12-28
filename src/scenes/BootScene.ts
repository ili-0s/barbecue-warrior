import Phaser from 'phaser';
import { LeaderboardService } from '../services/LeaderboardService';
import { buildArtTextures, queueArtOverrides } from '../art/textures';
import { getSfx } from './ui';

// Starts everything up, then sends the browser to the right first screen:
//   ?mode=duel   the original duel
//   ?view=board  a read-only leaderboard for a second monitor
//   otherwise    the Home screen
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    queueArtOverrides(this);
  }

  create() {
    buildArtTextures(this);
    this.registry.set('leaderboard', new LeaderboardService());

    // Right click is the parry, so the browser's menu must never open on the canvas.
    this.input.mouse?.disableContextMenu();

    const params = new URLSearchParams(window.location.search);
    const readOnlyBoard = params.get('view') === 'board';
    const sfx = getSfx(this);
    sfx.setMusicEnabled(!readOnlyBoard);
    if (!readOnlyBoard) sfx.bindAutoUnlock();

    if (params.get('mode') === 'duel') this.scene.start('duel');
    else if (readOnlyBoard) this.scene.start('leaderboard', { readOnly: true });
    else this.scene.start('home');
  }
}
