import Phaser from 'phaser';
import { LeaderboardService } from '../services/LeaderboardService';
import { buildArtTextures, queueArtOverrides } from '../art/textures';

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
    if (params.get('mode') === 'duel') this.scene.start('duel');
    else if (params.get('view') === 'board') this.scene.start('leaderboard', { readOnly: true });
    else this.scene.start('home');
  }
}
