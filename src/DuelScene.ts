import Phaser from 'phaser';
import { TUNING } from './config';
import { Fighter } from './Fighter';

const PANEER = 0xf5e6c8;
const CAPSICUM = 0x3f9b45;

export class DuelScene extends Phaser.Scene {
  player!: Fighter;
  enemy!: Fighter;
  streak = 0; // parries in a row without getting hit
  over = false;
  started = false;

  private canRestartAt = 0;
  private hud!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;

  constructor() {
    super('duel');
  }

  // Runs once when the duel starts (and again on every restart).
  create() {
    this.streak = 0;
    this.over = false;
    this.started = false;

    this.add.rectangle(480, 470, 960, 140, 0x3a2a22); // ground
    this.player = new Fighter(this, 360, 350, PANEER, 1, TUNING.playerHealth);
    this.enemy = new Fighter(this, 600, 350, CAPSICUM, -1, TUNING.enemyHealth);
    this.startEnemyWait();

    const style = { fontFamily: 'sans-serif', color: '#ffffff', align: 'center' };
    this.hud = this.add.text(480, 30, '', { ...style, fontSize: '24px' }).setOrigin(0.5, 0);
    this.message = this.add.text(480, 180, '', { ...style, fontSize: '44px' }).setOrigin(0.5);
    this.add
      .text(480, 500, 'RIGHT CLICK: parry when the opponent flashes red\nLEFT CLICK: strike while it is stunned', {
        ...style,
        fontSize: '18px',
      })
      .setOrigin(0.5);
    this.updateHud();
    this.message.setText('Click to start');

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.started) {
        this.started = true;
        this.message.setText('');
        return;
      }
      if (this.over) {
        if (this.time.now >= this.canRestartAt) this.scene.restart();
        return;
      }
      if (pointer.rightButtonDown()) this.parry();
      else this.attack();
    });
  }

  // Runs about 60 times a second. This is the "game loop".
  update(_time: number, delta: number) {
    if (!this.started || this.over) return;
    if (this.player.tick(delta)) this.nextPlayerState();
    if (!this.over && this.enemy.tick(delta)) this.nextEnemyState();
  }

  private attack() {
    if (this.player.state === 'ready') this.player.setState('windup', TUNING.attackWindupMs);
  }

  private parry() {
    if (this.player.state === 'ready') this.player.setState('parry', TUNING.parryWindowMs);
  }

  private nextPlayerState() {
    switch (this.player.state) {
      case 'windup':
        this.player.setState('recover', TUNING.attackRecoverMs);
        this.resolvePlayerHit();
        break;
      case 'parry': // the window closed and nothing was caught
        this.player.setState('cooldown', TUNING.parryCooldownMs);
        break;
      default:
        this.player.setState('ready');
    }
  }

  private nextEnemyState() {
    switch (this.enemy.state) {
      case 'ready':
        this.enemy.setState('windup', this.randomMs(TUNING.enemyWindupMs));
        break;
      case 'windup':
        this.enemy.setState('lunge', TUNING.enemyLungeMs);
        break;
      case 'lunge':
        this.resolveEnemyHit();
        break;
      default: // recover or stunned
        this.startEnemyWait();
    }
  }

  private startEnemyWait() {
    this.enemy.setState('ready', this.randomMs(TUNING.enemyWaitMs));
  }

  private resolvePlayerHit() {
    const special = this.streak >= TUNING.parriesForSpecial;

    // The opponent's guard stops normal attacks unless it is stunned.
    if (this.enemy.state !== 'stunned' && !special) {
      this.say('Blocked');
      return;
    }

    this.enemy.health -= special ? TUNING.specialDamage : 1;
    if (special) this.streak = 0;
    this.say(special ? 'SKEWER SLAM!' : 'Hit!');
    this.cameras.main.shake(special ? 250 : 80, special ? 0.015 : 0.005);
    this.updateHud();

    if (this.enemy.health <= 0) this.finish('You skewered the capsicum!');
    else this.enemy.setState('recover', TUNING.enemyRecoverMs);
  }

  private resolveEnemyHit() {
    if (this.player.state === 'parry') {
      this.streak += 1;
      this.player.setState('ready');
      this.enemy.setState('stunned', TUNING.enemyStunMs);
      this.say('PARRY!');
    } else {
      this.player.health -= 1;
      this.streak = 0;
      this.player.setState('ready'); // getting hit cancels your own move
      this.enemy.setState('recover', TUNING.enemyRecoverMs);
      this.say('Ouch!');
      this.cameras.main.shake(150, 0.01);
    }
    this.updateHud();

    if (this.player.health <= 0) this.finish('You got grilled!');
  }

  private finish(text: string) {
    this.over = true;
    this.canRestartAt = this.time.now + 800; // ignore panic clicks
    this.tweens.killTweensOf(this.message);
    this.message.setText(`${text}\nClick to continue`).setAlpha(1);
  }

  private say(text: string) {
    this.tweens.killTweensOf(this.message);
    this.message.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.message, alpha: 0, delay: 350, duration: 250 });
  }

  private updateHud() {
    const special =
      this.streak >= TUNING.parriesForSpecial
        ? 'SPECIAL READY: left click!'
        : `Parry streak: ${this.streak}/${TUNING.parriesForSpecial}`;
    this.hud.setText(
      `Paneer ${this.hearts(this.player.health)}      Capsicum ${this.hearts(this.enemy.health)}\n${special}`,
    );
  }

  private hearts(count: number) {
    return '♥'.repeat(Math.max(count, 0));
  }

  private randomMs(range: { min: number; max: number }) {
    return Phaser.Math.Between(range.min, range.max);
  }
}
