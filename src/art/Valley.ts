import Phaser from 'phaser';
import { ART, BRAWLER } from '../config';
import { backgroundTexture, bake, CLOUD_TEXTURE, EMBER_TEXTURE, FLAG_TEXTURE, LANTERN_TEXTURE, sceneryTexture, SHIMMER_TEXTURE, SMOKE_TEXTURE } from './textures';
import type { BackgroundLayer } from './overrides';
import { birdWrapSpan, cloudWrapSpan, flapFrame, shimmerAlpha, stallScreenPlacement, wrap, type ValleyMode } from './valleyLayout';

interface Layer {
  sprite: Phaser.GameObjects.TileSprite;
  parallax: number;
}

interface Drifter {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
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

interface SwayingFlag {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  phase: number;
}

interface LanternGlow {
  sprite: Phaser.GameObjects.Image;
  phase: number;
}

const FALLBACK_LAYERS: Record<BackgroundLayer, string> = {
  sky_mountains: 'valley-fallback:sky-mountains',
  mid_hills_trees: 'valley-fallback:mid-hills-trees',
  river_bank: 'valley-fallback:river-bank',
  road_floor: 'valley-fallback:road-floor',
};

export class Valley {
  private readonly layers: Layer[] = [];
  private readonly clouds: Drifter[] = [];
  private readonly birds: Drifter[] = [];
  private readonly shimmer: Particle[] = [];
  private readonly smoke: Particle[] = [];
  private readonly embers: Particle[] = [];
  private readonly flags: SwayingFlag[] = [];
  private readonly lanterns: LanternGlow[] = [];
  private readonly stall: Phaser.GameObjects.Container;
  private readonly mode: ValleyMode;
  private clockMs = 0;
  private shimmerClockMs = 0;
  private smokeClockMs = 0;
  private emberClockMs = 0;

  constructor(private readonly scene: Phaser.Scene, mode: ValleyMode = 'path') {
    this.mode = mode;
    this.buildFallbackLayers();
    this.addLayer('sky_mountains', -1600, ART.parallax.sky_mountains);
    this.addLayer('mid_hills_trees', -1500, ART.parallax.mid_hills_trees);
    this.addLayer('river_bank', -1400, ART.parallax.river_bank);
    this.addLayer('road_floor', -1300, ART.parallax.road_floor);
    this.createClouds();
    this.createBirds();
    this.createShimmer();
    this.stall = this.createStall();
  }

  update(scrollX: number, deltaMs: number): void {
    const frame = Math.min(deltaMs, 50);
    this.clockMs += frame;

    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      layer.sprite.tilePositionX = scrollX * layer.parallax;
    }

    const cloudSpan = cloudWrapSpan(BRAWLER.viewWidth, ART.clouds.width);
    for (let i = 0; i < this.clouds.length; i++) {
      const cloud = this.clouds[i];
      const drift = (this.clockMs / 1000) * ART.clouds.driftPxPerSecond;
      cloud.sprite.x = wrap(cloud.baseX - scrollX * ART.clouds.parallax + drift, cloudSpan) - ART.clouds.width / 2;
      cloud.sprite.y = cloud.baseY + Math.sin(this.clockMs / ART.clouds.bobPeriodMs + i) * ART.clouds.bobAmplitudePx;
    }

    const birdSpan = birdWrapSpan(BRAWLER.viewWidth, ART.birds.frameWidth);
    for (let i = 0; i < this.birds.length; i++) {
      const bird = this.birds[i];
      const drift = (this.clockMs / 1000) * ART.birds.driftPxPerSecond;
      bird.sprite.x = wrap(bird.baseX - scrollX * ART.birds.parallax + drift, birdSpan) - ART.birds.frameWidth / 2;
      bird.sprite.y = bird.baseY + Math.sin(this.clockMs / ART.birds.bobPeriodMs + i * 2) * ART.birds.bobAmplitudePx;
      bird.sprite.setFrame(flapFrame(this.clockMs, ART.birds.flapPeriodMs) === 0 ? 'flap-up' : 'flap-down');
    }

    this.updateShimmer(frame);
    if (this.mode !== 'menu') {
      this.smokeClockMs += frame;
      while (this.smokeClockMs >= ART.smoke.spawnEveryMs) {
        this.smokeClockMs -= ART.smoke.spawnEveryMs;
        this.activateParticle(this.smoke, ART.smoke);
      }
      this.emberClockMs += frame;
      while (this.emberClockMs >= ART.embers.spawnEveryMs) {
        this.emberClockMs -= ART.embers.spawnEveryMs;
        this.activateParticle(this.embers, ART.embers);
      }
      this.updateParticles(this.smoke, frame, ART.smoke, true);
      this.updateParticles(this.embers, frame, ART.embers, false);
    }

    const stallX = stallScreenPlacement(this.mode, scrollX, BRAWLER.viewWidth, ART.stall.homeX, ART.stall.firstX, ART.stall.everyPx);
    this.stall.setVisible(stallX !== null);
    if (stallX !== null) this.stall.x = stallX;
    for (let i = 0; i < this.flags.length; i++) {
      const flag = this.flags[i];
      flag.sprite.x = flag.x;
      flag.sprite.y = flag.y + Math.sin(this.clockMs / ART.stall.flagPeriodMs * Math.PI * 2 + flag.phase) * ART.stall.flagBobPx;
      flag.sprite.setAngle(Math.sin(this.clockMs / ART.stall.flagPeriodMs * Math.PI * 2 + flag.phase) * ART.stall.flagSwayDeg);
    }
    for (let i = 0; i < this.lanterns.length; i++) {
      const lantern = this.lanterns[i];
      lantern.sprite.setAlpha(ART.stall.lanternBaseAlpha + Math.sin(this.clockMs / ART.stall.lanternPulseMs * Math.PI * 2 + lantern.phase) * ART.stall.lanternAlphaPulse);
    }
  }

  private buildFallbackLayers(): void {
    const size = BRAWLER.viewWidth;
    const height = BRAWLER.viewHeight;
    bake(this.scene, FALLBACK_LAYERS.sky_mountains, size, height, (g) => {
      const bands = [0x81d8f4, 0x9cdeeb, 0xc4e7d0, 0xf9d49a];
      for (let i = 0; i < bands.length; i++) g.fillStyle(bands[i], 1).fillRect(0, i * 270, size, 271);
      g.fillStyle(0xfff2bd, 0.9).fillCircle(1510, 182, 78);
      g.fillStyle(0x899cab, 1).fillTriangle(0, 528, 354, 315, 720, 528).fillTriangle(540, 528, 885, 354, 1210, 528).fillTriangle(1220, 528, 1456, 350, 1920, 528);
    });
    bake(this.scene, FALLBACK_LAYERS.mid_hills_trees, size, height, (g) => {
      g.fillStyle(0x88b878, 0.8).fillTriangle(0, 570, 600, 450, 1100, 780).fillTriangle(650, 780, 1390, 455, 1920, 760);
      g.fillStyle(0x477b5c, 1).fillTriangle(0, 680, 490, 505, 1000, 810).fillTriangle(850, 810, 1380, 525, 1920, 700);
      for (let x = 30; x < size; x += 140) {
        g.fillStyle(x % 280 === 30 ? 0x315d4a : 0x3b6b50, 0.9);
        g.fillTriangle(x, 790, x + 36, 575, x + 76, 790);
      }
    });
    bake(this.scene, FALLBACK_LAYERS.river_bank, size, height, (g) => {
      g.fillStyle(0x5d9c67, 1).fillRect(0, 426, size, 386);
      g.fillStyle(0x4ca8b7, 1).fillRect(0, 466, size, 289);
      g.lineStyle(7, 0xb6eee0, 0.55);
      for (let x = 20; x < size; x += 180) g.lineBetween(x, 520, x + 92, 520);
      g.fillStyle(0x7b9b61, 0.85).fillRect(0, 749, size, 161);
    });
    bake(this.scene, FALLBACK_LAYERS.road_floor, size, height, (g) => {
      g.fillStyle(0xc9a477, 1).fillRect(0, 650, size, height - 650);
      g.lineStyle(7, 0x70543f, 0.5);
      for (let x = 0; x < size; x += 160) {
        g.lineBetween(x, 700, x + 70, 760);
        g.lineBetween(x + 70, 760, x + 150, 760);
        g.lineBetween(x, 820, x + 80, 820);
      }
      g.lineStyle(14, 0xf1d29a, 0.9).lineBetween(0, 650, size, 650);
    });
  }

  private addLayer(layer: BackgroundLayer, depth: number, parallax: number): void {
    const key = backgroundTexture(this.scene, layer) ?? FALLBACK_LAYERS[layer];
    const sprite = this.scene.add
      .tileSprite(0, 0, BRAWLER.viewWidth, BRAWLER.viewHeight, key)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(depth);
    this.layers.push({ sprite, parallax });
  }

  private createClouds(): void {
    const texture = sceneryTexture(this.scene, 'cloud');
    for (let i = 0; i < ART.clouds.poolSize; i++) {
      const baseX = (i * 421 + 110) % cloudWrapSpan(BRAWLER.viewWidth, ART.clouds.width);
      const baseY = ART.clouds.yMin + i * ART.clouds.yStep;
      const sprite = this.scene.add.image(baseX, baseY, texture).setDisplaySize(ART.clouds.width, ART.clouds.height).setScrollFactor(0).setDepth(-1550);
      this.clouds.push({ sprite, baseX, baseY });
    }
  }

  private createBirds(): void {
    const texture = sceneryTexture(this.scene, 'bird');
    for (let i = 0; i < ART.birds.poolSize; i++) {
      const baseX = (i * 617 + 340) % birdWrapSpan(BRAWLER.viewWidth, ART.birds.frameWidth);
      const baseY = ART.birds.yMin + i * ART.birds.yStep;
      const sprite = this.scene.add.image(baseX, baseY, texture, 'flap-up').setDisplaySize(ART.birds.frameWidth, ART.birds.frameHeight).setScrollFactor(0).setDepth(-1450);
      this.birds.push({ sprite, baseX, baseY });
    }
  }

  private createShimmer(): void {
    for (let i = 0; i < ART.shimmer.poolSize; i++) {
      const sprite = this.scene.add.image(0, 0, SHIMMER_TEXTURE).setOrigin(0, 0.5).setScrollFactor(0).setDepth(-1350).setVisible(false);
      this.shimmer.push({ sprite, ageMs: ART.shimmer.lifetimeMs, lifetimeMs: ART.shimmer.lifetimeMs, velocityX: 0, velocityY: 0, rotationSpeed: 0, startScale: 1 });
    }
  }

  private createStall(): Phaser.GameObjects.Container {
    const imageKey = sceneryTexture(this.scene, 'tandoor_stall');
    const image = this.scene.add.image(0, 0, imageKey).setDisplaySize(ART.stall.width, ART.stall.height);
    const parts: Phaser.GameObjects.GameObject[] = [image];
    for (let i = 0; i < ART.stall.flagCount; i++) {
      const x = -ART.stall.width * 0.38 + i * (ART.stall.width * 0.76) / (ART.stall.flagCount - 1);
      const y = -ART.stall.height * 0.28;
      const flag = this.scene.add.image(x, y, FLAG_TEXTURE).setOrigin(0.5, 0).setDisplaySize(34, 44);
      parts.push(flag);
      this.flags.push({ sprite: flag, x, y, phase: i * 1.1 });
    }
    for (let i = 0; i < ART.stall.lanternCount; i++) {
      const x = (i === 0 ? -1 : 1) * ART.stall.width * 0.34;
      const y = -ART.stall.height * 0.22;
      const glow = this.scene.add.image(x, y, LANTERN_TEXTURE).setDisplaySize(72, 72);
      const bulb = this.scene.add.circle(x, y + 15, 9, 0xffe6a1, 0.95);
      parts.push(glow, bulb);
      this.lanterns.push({ sprite: glow, phase: i * Math.PI });
    }

    const x = this.mode === 'home' ? ART.stall.homeX : ART.stall.firstX;
    const stall = this.scene.add.container(x, ART.stall.baseY, parts).setDepth(-600).setVisible(this.mode !== 'menu');
    if (this.mode !== 'menu') {
      this.createParticles(this.smoke, ART.smoke.poolSize, SMOKE_TEXTURE, 18, ART.smoke.minScale, ART.smoke.maxScale, stall);
      this.createParticles(this.embers, ART.embers.poolSize, EMBER_TEXTURE, 18, ART.embers.minScale, ART.embers.maxScale, stall);
    }
    return stall;
  }

  private createParticles(pool: Particle[], size: number, texture: string, depth: number, minScale: number, maxScale: number, parent: Phaser.GameObjects.Container): void {
    for (let i = 0; i < size; i++) {
      const sprite = this.scene.add.image(ART.stall.mouthX, ART.stall.mouthY, texture).setVisible(false).setDepth(depth);
      parent.add(sprite);
      pool.push({ sprite, ageMs: 0, lifetimeMs: 1, velocityX: 0, velocityY: 0, rotationSpeed: 0, startScale: minScale + Math.random() * (maxScale - minScale) });
    }
  }

  private activateParticle(pool: Particle[], settings: typeof ART.smoke | typeof ART.embers): void {
    for (let i = 0; i < pool.length; i++) {
      const particle = pool[i];
      if (particle.ageMs < particle.lifetimeMs) continue;
      const variation = 1 + (Math.random() * 2 - 1) * settings.lifetimeVariance;
      particle.ageMs = 0;
      particle.lifetimeMs = settings.lifetimeMs * variation;
      particle.velocityX = (Math.random() * 2 - 1) * settings.driftX;
      particle.velocityY = settings.speedY * (1 + (Math.random() * 2 - 1) * settings.speedVariance);
      particle.rotationSpeed = (Math.random() * 2 - 1) * settings.spinSpeed;
      particle.startScale = settings.minScale + Math.random() * (settings.maxScale - settings.minScale);
      particle.sprite.setPosition(ART.stall.mouthX + (Math.random() * 2 - 1) * ART.stall.particleSpreadPx, ART.stall.mouthY).setScale(particle.startScale).setAlpha(settings.alpha).setRotation(0).setVisible(true);
      return;
    }
  }

  private updateParticles(pool: Particle[], deltaMs: number, settings: typeof ART.smoke | typeof ART.embers, grow: boolean): void {
    for (let i = 0; i < pool.length; i++) {
      const particle = pool[i];
      if (particle.ageMs >= particle.lifetimeMs) continue;
      particle.ageMs += deltaMs;
      if (particle.ageMs >= particle.lifetimeMs) {
        particle.sprite.setVisible(false);
        continue;
      }
      const progress = particle.ageMs / particle.lifetimeMs;
      particle.sprite.x += particle.velocityX * deltaMs / 1000;
      particle.sprite.y += particle.velocityY * deltaMs / 1000;
      particle.sprite.rotation += particle.rotationSpeed * deltaMs / 1000;
      particle.sprite.setAlpha(settings.alpha * (1 - progress));
      if (grow) particle.sprite.setScale(particle.startScale * (1 + progress * ART.smoke.scaleGrowth));
    }
  }

  private updateShimmer(deltaMs: number): void {
    this.shimmerClockMs += deltaMs;
    while (this.shimmerClockMs >= ART.shimmer.spawnEveryMs) {
      this.shimmerClockMs -= ART.shimmer.spawnEveryMs;
      this.activateShimmer();
    }
    for (let i = 0; i < this.shimmer.length; i++) {
      const streak = this.shimmer[i];
      if (streak.ageMs >= streak.lifetimeMs) continue;
      streak.ageMs += deltaMs;
      if (streak.ageMs >= streak.lifetimeMs) {
        streak.sprite.setVisible(false);
        continue;
      }
      streak.sprite.x += streak.velocityX * deltaMs / 1000;
      streak.sprite.setAlpha(shimmerAlpha(streak.ageMs, streak.lifetimeMs, ART.shimmer.maxAlpha));
    }
  }

  private activateShimmer(): void {
    for (let i = 0; i < this.shimmer.length; i++) {
      const streak = this.shimmer[i];
      if (streak.ageMs < streak.lifetimeMs) continue;
      streak.ageMs = 0;
      streak.lifetimeMs = ART.shimmer.lifetimeMs * (ART.shimmer.lifetimeMinScale + Math.random() * ART.shimmer.lifetimeVariance);
      streak.velocityX = ART.shimmer.speedPxPerSecond * (ART.shimmer.speedMinScale + Math.random() * ART.shimmer.speedVariance);
      streak.sprite.setPosition(Math.random() * BRAWLER.viewWidth, ART.shimmer.yMin + Math.random() * (ART.shimmer.yMax - ART.shimmer.yMin));
      streak.sprite.setRotation((Math.random() - 0.5) * ART.shimmer.rotationJitter).setAlpha(0).setVisible(true);
      return;
    }
  }
}