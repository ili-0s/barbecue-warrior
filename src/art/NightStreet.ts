import Phaser from 'phaser';
import { ART, BRAWLER } from '../config';
import { backgroundTexture, EMBER_TEXTURE, SMOKE_TEXTURE } from './textures';
import type { BackgroundLayer } from './overrides';

interface Layer {
  sprite: Phaser.GameObjects.TileSprite;
  parallax: number;
}

interface Particle {
  sprite: Phaser.GameObjects.Image;
  ageMs: number;
  lifetimeMs: number;
  velocityX: number;
  velocityY: number;
  rotationSpeed: number;
  startScale: number;
}

interface LightBulb {
  sprite: Phaser.GameObjects.Arc;
  baseY: number;
  phase: number;
}

const SKY_TEXTURE = 'night-street:sky';
const BUILDING_TEXTURE = 'night-street:buildings';
const STALL_TEXTURE = 'night-street:stalls';
const FLOOR_TEXTURE = 'night-street:floor';

function ensureTexture(scene: Phaser.Scene, key: string, width: number, height: number, draw: (graphics: Phaser.GameObjects.Graphics) => void) {
  if (scene.textures.exists(key)) return;
  const graphics = scene.make.graphics({ add: false });
  draw(graphics);
  graphics.generateTexture(key, width, height);
  graphics.destroy();
}

export class NightStreet {
  private readonly layers: Layer[] = [];
  private readonly embers: Particle[] = [];
  private readonly smoke: Particle[] = [];
  private readonly bulbs: LightBulb[] = [];
  private emberClockMs = 0;
  private smokeClockMs = 0;
  private clockMs = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const { viewWidth, viewHeight, floorMinY } = BRAWLER;
    const floorTop = floorMinY - 22;
    this.buildProceduralTextures(floorTop);
    this.addLayer('sky', SKY_TEXTURE, 0, viewHeight, -1000, ART.parallax.sky);
    this.addLayer('buildings', BUILDING_TEXTURE, 0, floorTop, -920, ART.parallax.buildings);
    this.addLayer('stalls', STALL_TEXTURE, 0, floorTop, -810, ART.parallax.stalls);
    this.addLayer('floor', FLOOR_TEXTURE, floorTop, viewHeight - floorTop, -700, ART.parallax.floor);
    this.buildStringLights();
    this.createParticles(this.embers, ART.embers.poolSize, EMBER_TEXTURE, -650, ART.embers.minScale, ART.embers.maxScale);
    this.createParticles(this.smoke, ART.smoke.poolSize, SMOKE_TEXTURE, -660, ART.smoke.minScale, ART.smoke.maxScale);
  }

  update(scrollX: number, deltaMs: number): void {
    this.clockMs += deltaMs;
    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      layer.sprite.tilePositionX = scrollX * layer.parallax;
    }

    for (let i = 0; i < this.bulbs.length; i++) {
      const bulb = this.bulbs[i];
      bulb.sprite.y = bulb.baseY + Math.sin((this.clockMs / ART.stringLights.swayPeriodMs) * Math.PI * 2 + bulb.phase) * ART.stringLights.swayAmplitude;
    }

    this.emberClockMs += deltaMs;
    while (this.emberClockMs >= ART.embers.spawnEveryMs) {
      this.emberClockMs -= ART.embers.spawnEveryMs;
      this.activateParticle(this.embers, ART.embers);
    }
    this.smokeClockMs += deltaMs;
    while (this.smokeClockMs >= ART.smoke.spawnEveryMs) {
      this.smokeClockMs -= ART.smoke.spawnEveryMs;
      this.activateParticle(this.smoke, ART.smoke);
    }

    this.updateParticles(this.embers, deltaMs, false);
    this.updateParticles(this.smoke, deltaMs, true);
  }

  private buildProceduralTextures(floorTop: number) {
    ensureTexture(this.scene, SKY_TEXTURE, BRAWLER.viewWidth, BRAWLER.viewHeight, (graphics) => {
      const bands = [0x111126, 0x17152d, 0x201a35, 0x292039, 0x35243a, 0x422a37, 0x4b2e35, 0x523330];
      const bandHeight = Math.ceil(BRAWLER.viewHeight / bands.length);
      for (let i = 0; i < bands.length; i++) {
        graphics.fillStyle(bands[i]);
        graphics.fillRect(0, i * bandHeight, BRAWLER.viewWidth, bandHeight + 1);
      }
      graphics.fillStyle(0xf1dba0, 0.95).fillCircle(760, 88, 31);
      graphics.fillStyle(0x28213a, 1).fillCircle(773, 78, 28);
      for (let i = 0; i < 38; i++) {
        const x = (i * 197 + 37) % BRAWLER.viewWidth;
        const y = (i * 83 + 23) % 205;
        graphics.fillStyle(i % 4 === 0 ? 0xffe6a1 : 0xe7d9de, i % 4 === 0 ? 0.8 : 0.55);
        graphics.fillCircle(x, y, i % 7 === 0 ? 2 : 1);
      }
    });

    ensureTexture(this.scene, BUILDING_TEXTURE, 720, floorTop, (graphics) => {
      const buildings = [
        { x: 15, top: 136, width: 116 }, { x: 151, top: 98, width: 91 },
        { x: 268, top: 158, width: 132 }, { x: 421, top: 120, width: 88 },
        { x: 535, top: 145, width: 142 },
      ];
      for (const building of buildings) {
        graphics.fillStyle(0x211c32).fillRect(building.x, building.top, building.width, floorTop - building.top);
        graphics.fillStyle(0x37283d).fillRect(building.x + 5, building.top + 6, building.width - 10, 4);
      }
      for (let buildingIndex = 0; buildingIndex < buildings.length; buildingIndex++) {
        const building = buildings[buildingIndex];
        const columns = Math.floor((building.width - 18) / 22);
        for (let row = 0; row < 5; row++) {
          for (let column = 0; column < columns; column++) {
            if ((row * 3 + column + buildingIndex) % 4 === 1) continue;
            graphics.fillStyle((row + column) % 3 === 0 ? 0xe3aa54 : 0x8e6570, 0.72);
            graphics.fillRect(building.x + 10 + column * 22, building.top + 24 + row * 31, 8, 12);
          }
        }
      }
    });

    ensureTexture(this.scene, STALL_TEXTURE, BRAWLER.viewWidth, floorTop, (graphics) => {
      graphics.fillStyle(0x47272a).fillRect(56, 205, 244, floorTop - 205);
      graphics.fillStyle(0xb5382a).fillRect(36, 185, 284, 28);
      graphics.fillStyle(0xffc15b).fillRect(36, 209, 284, 4);
      for (let i = 0; i < 8; i++) {
        graphics.fillStyle(i % 2 === 0 ? 0xe3a044 : 0x8d292a);
        graphics.fillTriangle(36 + i * 36, 185, 54 + i * 36, 185, 45 + i * 36, 212);
      }
      graphics.fillStyle(0x39263a).fillRect(396, 226, 194, floorTop - 226);
      graphics.fillStyle(0xd98b2b).fillRect(376, 208, 234, 25);
      graphics.fillStyle(0xe6bf78).fillRect(390, 212, 204, 4);
      graphics.fillStyle(0x5b3025).fillEllipse(742, floorTop - 24, 76, 52);
      graphics.fillStyle(0x231b24).fillEllipse(742, floorTop - 25, 54, 35);
      graphics.fillStyle(0xff852e, 0.9).fillEllipse(742, floorTop - 27, 35, 22);
      graphics.fillStyle(0xffcc67, 0.9).fillEllipse(742, floorTop - 30, 17, 12);
    });

    ensureTexture(this.scene, FLOOR_TEXTURE, 160, BRAWLER.viewHeight - floorTop, (graphics) => {
      graphics.fillStyle(0x392922).fillRect(0, 0, 160, BRAWLER.viewHeight - floorTop);
      graphics.fillStyle(0x47332b).fillRect(0, 0, 160, 4);
      graphics.lineStyle(2, 0x261d1b, 0.85);
      graphics.lineBetween(44, 4, 4, BRAWLER.viewHeight - floorTop);
      graphics.lineBetween(124, 4, 160, BRAWLER.viewHeight - floorTop);
      graphics.lineStyle(1, 0x594237, 0.55);
      graphics.lineBetween(0, 78, 160, 78);
      graphics.lineBetween(0, 156, 160, 156);
    });
  }

  private addLayer(layer: BackgroundLayer, proceduralKey: string, y: number, height: number, depth: number, parallax: number) {
    const key = backgroundTexture(this.scene, layer) ?? proceduralKey;
    const sprite = this.scene.add
      .tileSprite(0, y, BRAWLER.viewWidth, height, key)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(depth);
    this.layers.push({ sprite, parallax });
  }

  private buildStringLights() {
    const wire = this.scene.add.graphics().setScrollFactor(0).setDepth(-790);
    wire.lineStyle(2, 0x27202a, 0.9);
    const count = 15;
    for (let i = 0; i < count; i++) {
      const x = 20 + (BRAWLER.viewWidth - 40) * (i / (count - 1));
      const baseY = 108 + Math.sin((i / (count - 1)) * Math.PI * 2) * 18;
      if (i > 0) {
        const previousX = 20 + (BRAWLER.viewWidth - 40) * ((i - 1) / (count - 1));
        const previousY = 108 + Math.sin(((i - 1) / (count - 1)) * Math.PI * 2) * 18;
        wire.lineBetween(previousX, previousY, x, baseY);
      }
      const sprite = this.scene.add.circle(x, baseY, i % 3 === 0 ? 5 : 4, i % 3 === 0 ? 0xffd47a : 0xff9f58, 0.9)
        .setScrollFactor(0)
        .setDepth(-780);
      this.bulbs.push({ sprite, baseY, phase: i * 0.71 });
    }
  }

  private createParticles(pool: Particle[], count: number, texture: string, depth: number, minScale: number, maxScale: number) {
    for (let i = 0; i < count; i++) {
      const sprite = this.scene.add.image(0, 0, texture).setScrollFactor(0).setDepth(depth).setVisible(false);
      sprite.setScale(minScale + Math.random() * (maxScale - minScale));
      pool.push({ sprite, ageMs: 1, lifetimeMs: 1, velocityX: 0, velocityY: 0, rotationSpeed: 0, startScale: sprite.scaleX });
    }
  }

  private activateParticle(pool: Particle[], settings: typeof ART.embers | typeof ART.smoke) {
    for (let i = 0; i < pool.length; i++) {
      const particle = pool[i];
      if (particle.ageMs < particle.lifetimeMs) continue;
      particle.ageMs = 0;
      particle.lifetimeMs = settings.lifetimeMs * (1 - settings.lifetimeVariance + Math.random() * settings.lifetimeVariance * 2);
      particle.velocityX = (Math.random() * 2 - 1) * settings.driftX;
      particle.velocityY = settings.speedY * (1 - settings.speedVariance + Math.random() * settings.speedVariance * 2);
      particle.rotationSpeed = (Math.random() * 2 - 1) * settings.spinSpeed;
      particle.sprite
        .setPosition(742 + (Math.random() * 34 - 17), BRAWLER.floorMinY - 48)
        .setAlpha(settings.alpha)
        .setScale(particle.startScale)
        .setRotation(0)
        .setVisible(true);
      return;
    }
  }

  private updateParticles(pool: Particle[], deltaMs: number, smoke: boolean) {
    for (let i = 0; i < pool.length; i++) {
      const particle = pool[i];
      if (particle.ageMs >= particle.lifetimeMs) continue;
      particle.ageMs += deltaMs;
      const progress = Math.min(1, particle.ageMs / particle.lifetimeMs);
      particle.sprite.x += particle.velocityX * (deltaMs / 1000);
      particle.sprite.y += particle.velocityY * (deltaMs / 1000);
      particle.sprite.rotation += particle.rotationSpeed * (deltaMs / 1000);
      particle.sprite.setAlpha((smoke ? ART.smoke.alpha : ART.embers.alpha) * (1 - progress));
      if (smoke) particle.sprite.setScale(particle.startScale * (1 + progress * ART.smoke.scaleGrowth));
      if (progress >= 1) particle.sprite.setVisible(false);
    }
  }
}