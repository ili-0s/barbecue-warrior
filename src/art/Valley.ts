import Phaser from 'phaser';
import { ART, BRAWLER, RENDER_SCALE } from '../config';
import {
  backgroundTexture,
  bake,
  BULB_TEXTURE,
  EMBER_TEXTURE,
  FIREFLY_TEXTURE,
  LANTERN_TEXTURE,
  sceneryTexture,
  SHIMMER_TEXTURE,
  SMOKE_TEXTURE,
} from './textures';
import { backgroundPngKey, type BackgroundLayer } from './overrides';
import {
  birdWrapSpan,
  cloudWrapSpan,
  flapFrame,
  shimmerAlpha,
  stallBuntingPoints,
  stallScreenPlacement,
  viewportOffset,
  wrap,
  type ValleyMode,
} from './valleyLayout';

interface Layer {
  sprite: Phaser.GameObjects.TileSprite;
  parallax: number;
  top: number;
  height: number;
  texScale: number;
}

interface Drifter {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  lastFrame?: number;
}

interface Firefly {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  phase: number;
  radius: number;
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

interface SwayingBulb {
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

const BULB_COLOURS = [0xffe08a, 0xffb347, 0xffd166, 0xfff3c4, 0xffa63d];

export class Valley {
  private readonly layers: Layer[] = [];
  private readonly clouds: Drifter[] = [];
  private readonly birds: Drifter[] = [];
  private readonly fireflies: Firefly[] = [];
  private readonly shimmer: Particle[] = [];
  private readonly smoke: Particle[] = [];
  private readonly embers: Particle[] = [];
  private readonly bulbs: SwayingBulb[] = [];
  private readonly lanterns: LanternGlow[] = [];
  private readonly stall: Phaser.GameObjects.Container;
  private readonly skyCap: Phaser.GameObjects.Rectangle;
  private readonly roadCap: Phaser.GameObjects.Rectangle;
  private readonly mode: ValleyMode;
  private viewW: number;
  private viewH: number;
  private extraX = 0;
  private extraY = 0;
  private clockMs = 0;
  private shimmerClockMs = 0;
  private smokeClockMs = 0;
  private emberClockMs = 0;

  constructor(private readonly scene: Phaser.Scene, mode: ValleyMode = 'path') {
    this.mode = mode;
    this.viewW = (scene.scale.width || BRAWLER.viewWidth * RENDER_SCALE) / RENDER_SCALE;
    this.viewH = (scene.scale.height || BRAWLER.viewHeight * RENDER_SCALE) / RENDER_SCALE;
    this.refreshOffsets();
    this.skyCap = scene.add.rectangle(0, 0, this.viewW, 1, 0x050812, 1).setOrigin(0).setScrollFactor(0).setDepth(-1650);
    this.roadCap = scene.add.rectangle(0, 0, this.viewW, 1, 0x141821, 1).setOrigin(0).setScrollFactor(0).setDepth(-1310);
    this.addLayer('sky_mountains', -1600, ART.parallax.sky_mountains);
    this.addLayer('mid_hills_trees', -1500, ART.parallax.mid_hills_trees);
    this.addLayer('river_bank', -1400, ART.parallax.river_bank);
    this.addLayer('road_floor', -1300, ART.parallax.road_floor);
    this.createClouds();
    this.createBirds();
    this.createShimmer();
    this.createFireflies();
    this.stall = this.createCamperCamp();
    this.applyViewportSize();

    const onResize = () => this.applyViewportSize();
    scene.scale.on('resize', onResize);
    scene.events.once('shutdown', () => scene.scale.off('resize', onResize));
  }

  update(scrollX: number, deltaMs: number): void {
    const frame = Math.min(deltaMs, 50);
    this.clockMs += frame;

    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      layer.sprite.tilePositionX = scrollX * layer.parallax * layer.texScale;
    }

    const cloudSpan = cloudWrapSpan(this.viewW, ART.clouds.width);
    for (let i = 0; i < this.clouds.length; i++) {
      const cloud = this.clouds[i];
      const drift = (this.clockMs / 1000) * ART.clouds.driftPxPerSecond;
      cloud.sprite.x = wrap(cloud.baseX - scrollX * ART.clouds.parallax + drift, cloudSpan) - ART.clouds.width / 2;
      cloud.sprite.y = this.extraY + cloud.baseY + Math.sin(this.clockMs / ART.clouds.bobPeriodMs + i) * ART.clouds.bobAmplitudePx;
    }

    const birdSpan = birdWrapSpan(this.viewW, ART.birds.frameWidth);
    const birdFrame = flapFrame(this.clockMs, ART.birds.flapPeriodMs);
    for (let i = 0; i < this.birds.length; i++) {
      const bird = this.birds[i];
      const drift = (this.clockMs / 1000) * ART.birds.driftPxPerSecond;
      bird.sprite.x = wrap(bird.baseX - scrollX * ART.birds.parallax + drift, birdSpan) - ART.birds.frameWidth / 2;
      bird.sprite.y = this.extraY + bird.baseY + Math.sin(this.clockMs / ART.birds.bobPeriodMs + i * 2) * ART.birds.bobAmplitudePx;
      if (bird.lastFrame !== birdFrame) {
        bird.lastFrame = birdFrame;
        bird.sprite.setFrame(birdFrame === 0 ? 'flap-up' : 'flap-down');
      }
    }

    const fireflySpan = this.viewW + 80;
    const tSec = this.clockMs / 1000;
    for (let i = 0; i < this.fireflies.length; i++) {
      const f = this.fireflies[i];
      const x = wrap(f.baseX - scrollX * 0.52 + tSec * ART.fireflies.driftSpeed * (i % 2 === 0 ? 1 : -0.7), fireflySpan) - 40;
      const y = this.extraY + f.baseY + Math.sin(tSec * 1.4 + f.phase) * f.radius;
      const pulse = 0.18 + 0.72 * (0.5 + 0.5 * Math.sin((this.clockMs / ART.fireflies.pulsePeriodMs) * Math.PI * 2 + f.phase));
      f.sprite.setPosition(x, y).setAlpha(pulse);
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

    const stallX = stallScreenPlacement(this.mode, scrollX, this.viewW, ART.stall.homeX, ART.stall.firstX, ART.stall.everyPx);
    this.stall.setVisible(stallX !== null);
    if (stallX !== null) this.stall.x = stallX;
    for (let i = 0; i < this.bulbs.length; i++) {
      const bulb = this.bulbs[i];
      const wave = Math.sin((this.clockMs / ART.stall.flagPeriodMs) * Math.PI * 2 + bulb.phase);
      bulb.sprite.x = bulb.x;
      bulb.sprite.y = bulb.y + wave * ART.stall.flagBobPx;
      bulb.sprite.setAngle(wave * ART.stall.flagSwayDeg);
      bulb.sprite.setAlpha(0.75 + 0.25 * Math.sin((this.clockMs / 900) * Math.PI + bulb.phase));
    }
    for (let i = 0; i < this.lanterns.length; i++) {
      const lantern = this.lanterns[i];
      lantern.sprite.setAlpha(
        ART.stall.lanternBaseAlpha + Math.sin((this.clockMs / ART.stall.lanternPulseMs) * Math.PI * 2 + lantern.phase) * ART.stall.lanternAlphaPulse,
      );
    }
  }

  private refreshOffsets(): void {
    this.viewW = (this.scene.scale.width || BRAWLER.viewWidth * RENDER_SCALE) / RENDER_SCALE;
    this.viewH = (this.scene.scale.height || BRAWLER.viewHeight * RENDER_SCALE) / RENDER_SCALE;
    const offset = viewportOffset(this.viewW, this.viewH, BRAWLER.viewWidth, BRAWLER.viewHeight);
    this.extraX = offset.extraX;
    this.extraY = offset.extraY;
  }

  private applyViewportSize(): void {
    this.refreshOffsets();
    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      layer.sprite.setPosition(0, this.extraY + layer.top);
      layer.sprite.setSize(this.viewW, layer.height);
      layer.sprite.tilePositionY = layer.top * layer.texScale;
    }
    this.skyCap.setPosition(0, 0).setSize(this.viewW, this.extraY + 4).setVisible(this.extraY > 0);
    this.roadCap.setPosition(0, this.extraY + BRAWLER.viewHeight - 4).setSize(this.viewW, this.extraY + 8).setVisible(this.extraY > 0);
  }

  private buildFallbackLayer(layer: BackgroundLayer): void {
    const size = BRAWLER.viewWidth;
    const height = BRAWLER.viewHeight;
    const s = size / 1920;
    if (layer === 'sky_mountains') {
      bake(this.scene, FALLBACK_LAYERS.sky_mountains, size, height, (g) => {
        const bands = [0x050812, 0x0b1528, 0x13263e, 0x1b3a4f];
        for (let i = 0; i < bands.length; i++) g.fillStyle(bands[i], 1).fillRect(0, i * 180, size, 181);
        g.fillStyle(0xe6f0ff, 0.92).fillCircle(1510 * s, 146 * s, 56 * s);
        g.fillStyle(0x112236, 1)
          .fillTriangle(0, 480 * s, 520 * s, 210 * s, 1060 * s, 480 * s)
          .fillTriangle(860 * s, 480 * s, 1360 * s, 220 * s, 1920 * s, 480 * s);
      });
    } else if (layer === 'mid_hills_trees') {
      bake(this.scene, FALLBACK_LAYERS.mid_hills_trees, size, height, (g) => {
        g.fillStyle(0x0b2024, 1).fillRect(0, 420 * s, size, 160 * s);
        for (let x = 20; x < 1920; x += 90) {
          g.fillStyle(x % 180 === 20 ? 0x071718 : 0x0d2b2a, 1);
          g.fillCircle((x + 28) * s, 435 * s, 42 * s);
        }
      });
    } else if (layer === 'river_bank') {
      bake(this.scene, FALLBACK_LAYERS.river_bank, size, height, (g) => {
        g.fillStyle(0x0a211b, 1).fillRect(0, 510 * s, size, 180 * s);
        g.fillStyle(0x0f3145, 1).fillRect(0, 546 * s, size, 102 * s);
      });
    } else {
      bake(this.scene, FALLBACK_LAYERS.road_floor, size, height, (g) => {
        g.fillStyle(0x252a35, 1).fillRect(0, 670 * s, size, height - 670 * s);
        g.fillStyle(0x121e1b, 1).fillRect(0, 660 * s, size, 18);
      });
    }
  }

  private addLayer(layer: BackgroundLayer, depth: number, parallax: number): void {
    const loaded = backgroundTexture(this.scene, layer);
    if (!loaded) this.buildFallbackLayer(layer);
    const key = loaded ?? FALLBACK_LAYERS[layer];
    const isCustomPng = loaded === backgroundPngKey(layer);
    const band = isCustomPng ? { top: 0, height: BRAWLER.viewHeight } : ART.layerBands[layer];
    const source = this.scene.textures.get(key).getSourceImage() as { height?: number } | null;
    const texScale = source?.height ? source.height / BRAWLER.viewHeight : 1;
    const sprite = this.scene.add
      .tileSprite(0, this.extraY + band.top, this.viewW, band.height, key)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(depth)
      .setTileScale(1 / texScale);
    sprite.tilePositionY = band.top * texScale;
    this.layers.push({ sprite, parallax, top: band.top, height: band.height, texScale });
  }

  private createClouds(): void {
    const texture = sceneryTexture(this.scene, 'cloud');
    for (let i = 0; i < ART.clouds.poolSize; i++) {
      const baseX = (i * 421 + 110) % cloudWrapSpan(this.viewW, ART.clouds.width);
      const baseY = ART.clouds.yMin + (i % 3) * ART.clouds.yStep;
      const sprite = this.scene.add
        .image(baseX, this.extraY + baseY, texture)
        .setDisplaySize(ART.clouds.width, ART.clouds.height)
        .setAlpha(0.75)
        .setScrollFactor(0)
        .setDepth(-1550);
      this.clouds.push({ sprite, baseX, baseY });
    }
  }

  private createBirds(): void {
    const texture = sceneryTexture(this.scene, 'bird');
    for (let i = 0; i < ART.birds.poolSize; i++) {
      const baseX = (i * 517 + 280) % birdWrapSpan(this.viewW, ART.birds.frameWidth);
      const baseY = ART.birds.yMin + i * ART.birds.yStep;
      const sprite = this.scene.add
        .image(baseX, this.extraY + baseY, texture, 'flap-up')
        .setDisplaySize(ART.birds.frameWidth, ART.birds.frameHeight)
        .setScrollFactor(0)
        .setDepth(-1450);
      this.birds.push({ sprite, baseX, baseY });
    }
  }

  private createFireflies(): void {
    const { poolSize, yMin, yMax } = ART.fireflies;
    for (let i = 0; i < poolSize; i++) {
      const baseX = (i * 197 + 63) % (this.viewW + 80);
      const baseY = yMin + ((i * 53) % Math.max(1, yMax - yMin));
      const scale = 0.45 + (i % 4) * 0.16;
      const sprite = this.scene.add
        .image(baseX, this.extraY + baseY, FIREFLY_TEXTURE)
        .setScale(scale)
        .setScrollFactor(0)
        .setDepth(-1320);
      this.fireflies.push({ sprite, baseX, baseY, phase: i * 1.13, radius: 6 + (i % 4) * 3 });
    }
  }

  private createShimmer(): void {
    for (let i = 0; i < ART.shimmer.poolSize; i++) {
      const sprite = this.scene.add.image(0, 0, SHIMMER_TEXTURE).setOrigin(0, 0.5).setScrollFactor(0).setDepth(-1350).setVisible(false);
      this.shimmer.push({ sprite, ageMs: ART.shimmer.lifetimeMs, lifetimeMs: ART.shimmer.lifetimeMs, velocityX: 0, velocityY: 0, rotationSpeed: 0, startScale: 1 });
    }
  }

  private createCamperCamp(): Phaser.GameObjects.Container {
    const imageKey = sceneryTexture(this.scene, 'camper_van');
    const image = this.scene.add.image(0, 0, imageKey).setDisplaySize(ART.stall.width, ART.stall.height);
    const parts: Phaser.GameObjects.GameObject[] = [image];
    const bulbPoints = stallBuntingPoints(ART.stall.width, ART.stall.height, ART.stall.flagCount);
    for (let i = 0; i < bulbPoints.length; i++) {
      const point = bulbPoints[i];
      const bulb = this.scene.add
        .image(point.x, point.y, BULB_TEXTURE)
        .setOrigin(0.5, 0)
        .setDisplaySize(14, 18)
        .setTint(BULB_COLOURS[i % BULB_COLOURS.length]);
      parts.push(bulb);
      this.bulbs.push({ sprite: bulb, x: point.x, y: point.y, phase: i * 0.9 });
    }
    // Campfire warm ambient glow + glowing headlight halo
    const campfireGlow = this.scene.add.image(ART.stall.mouthX, ART.stall.mouthY - 6, LANTERN_TEXTURE).setDisplaySize(130, 110);
    const headlightGlow = this.scene.add.image(ART.stall.lanternOffsetX + 12, ART.stall.lanternOffsetY - 4, LANTERN_TEXTURE).setDisplaySize(76, 76);
    parts.push(campfireGlow, headlightGlow);
    this.lanterns.push({ sprite: campfireGlow, phase: 0 }, { sprite: headlightGlow, phase: Math.PI * 0.7 });

    const x = this.mode === 'home' ? ART.stall.homeX : ART.stall.firstX;
    const y = this.mode === 'home' ? ART.stall.homeY : ART.stall.baseY;
    const stall = this.scene.add.container(x, y, parts).setDepth(-600).setVisible(this.mode !== 'menu');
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
      particle.sprite.x += (particle.velocityX * deltaMs) / 1000;
      particle.sprite.y += (particle.velocityY * deltaMs) / 1000;
      particle.sprite.rotation += (particle.rotationSpeed * deltaMs) / 1000;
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
      streak.sprite.x += (streak.velocityX * deltaMs) / 1000;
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
      streak.sprite.setPosition(
        Math.random() * this.viewW,
        this.extraY + ART.shimmer.yMin + Math.random() * (ART.shimmer.yMax - ART.shimmer.yMin),
      );
      streak.sprite.setRotation((Math.random() - 0.5) * ART.shimmer.rotationJitter).setAlpha(0).setVisible(true);
      return;
    }
  }
}
