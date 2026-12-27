import Phaser from 'phaser';
import { ARENA, TUNING } from './config';
import { Fighter, type AttackHeight } from './Fighter';

const PANEER = 0xf5e6c8;
const CAPSICUM = 0x3f9b45;

export class DuelScene extends Phaser.Scene {
  player!: Fighter;
  enemy!: Fighter;
  streak = 0; // parries in a row without getting hit
  over = false;
  started = false;

  private canRestartAt = 0;
  private keys!: Record<'left' | 'right' | 'jump' | 'down' | 'shift', Phaser.Input.Keyboard.Key>;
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

    // The duel is drawn for 960x540; zoom to fill the viewport cleanly under EXPAND.
    const fitDuel = () => {
      const zoom = Math.min((this.scale.width || 1920) / 960, (this.scale.height || 1080) / 540);
      this.cameras.main.setBackgroundColor('#1d1411').setZoom(zoom).centerOn(480, 270);
    };
    fitDuel();
    this.scale.on('resize', fitDuel);
    this.events.once('shutdown', () => this.scale.off('resize', fitDuel));

    this.add.rectangle(480, 470, 2400, 320, 0x3a2a22); // ground
    this.player = new Fighter(this, 300, PANEER, 1, TUNING.playerHealth);
    this.enemy = new Fighter(this, 660, CAPSICUM, -1, TUNING.enemyHealth);
    this.startEnemyWait();

    const style = { fontFamily: 'sans-serif', color: '#ffffff', align: 'center', resolution: 2 };
    this.hud = this.add.text(480, 30, '', { ...style, fontSize: '24px' }).setOrigin(0.5, 0);
    this.message = this.add.text(480, 180, '', { ...style, fontSize: '44px' }).setOrigin(0.5);
    this.add
      .text(480, 480, [
        'A / D: move      W: jump      SHIFT or S: crouch',
        'RIGHT CLICK: parry      LEFT CLICK: strike a stunned opponent',
        'HIGH attack: duck or parry      LOW attack: jump or parry',
      ], {
        ...style,
        fontSize: '18px',
      })
      .setOrigin(0.5);
    this.updateHud();
    this.message.setText('Click to start');

    this.keys = this.input.keyboard!.addKeys({
      left: 'A',
      right: 'D',
      jump: 'W',
      down: 'S',
      shift: 'SHIFT',
    }) as typeof this.keys;
    // Jump on the key press itself, so that a very quick tap still counts.
    this.keys.jump.off('down').on('down', () => {
      if (this.started && !this.over) this.player.jump();
    });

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
    this.movePlayer(delta);
    this.moveEnemy(delta);
    if (this.player.tick(delta)) this.nextPlayerState();
    if (!this.over && this.enemy.tick(delta)) this.nextEnemyState();
  }

  private movePlayer(delta: number) {
    const { left, right, down, shift } = this.keys;
    this.player.crouching = (down.isDown || shift.isDown) && !this.player.airborne;

    // Attacking or crouching roots you to the spot.
    const busy = this.player.state === 'windup' || this.player.state === 'recover';
    if (busy || this.player.crouching) return;

    const direction = Number(right.isDown) - Number(left.isDown); // -1, 0 or 1
    const x = this.player.x + (direction * TUNING.walkSpeed * delta) / 1000;
    this.player.x = Phaser.Math.Clamp(x, ARENA.minX, this.enemy.x - TUNING.minGap);
  }

  private moveEnemy(delta: number) {
    const { state } = this.enemy;
    let step = 0;

    if ((state === 'ready' || state === 'windup') && this.distance() > TUNING.enemyDistance) {
      step = (TUNING.enemyWalkSpeed * delta) / 1000;
    } else if (state === 'lunge') {
      step = (TUNING.lungeStep * delta) / TUNING.enemyLungeMs;
    }

    this.enemy.x = Math.max(this.enemy.x - step, this.player.x + TUNING.minGap);
  }

  private distance() {
    return this.enemy.x - this.player.x;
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
        // Only attack from close enough; otherwise keep walking in.
        if (this.distance() <= TUNING.reach) {
          this.enemy.setState('windup', this.randomMs(TUNING.enemyWindupMs));
        } else {
          this.enemy.setState('ready', 100);
        }
        break;
      case 'windup':
        this.enemy.attackHeight = this.chooseAttackHeight();
        this.enemy.setState('lunge', TUNING.enemyLungeMs);
        break;
      case 'lunge':
        this.resolveEnemyHit();
        break;
      default: // recover or stunned
        this.startEnemyWait();
    }
  }

  // Holding crouch forever doesn't work: the opponent goes low against it.
  private chooseAttackHeight(): AttackHeight {
    if (this.player.crouching) return 'low';
    if (this.player.airborne) return 'high';
    return Phaser.Math.Between(0, 1) === 0 ? 'high' : 'low';
  }

  private startEnemyWait() {
    this.enemy.attackHeight = null;
    this.enemy.setState('ready', this.randomMs(TUNING.enemyWaitMs));
  }

  private resolvePlayerHit() {
    const special = this.streak >= TUNING.parriesForSpecial;

    if (this.distance() > TUNING.reach) {
      this.say('Too far');
      return;
    }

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
    const inReach = this.distance() <= TUNING.reach;
    const ducked = this.enemy.attackHeight === 'high' && this.player.crouching;
    const jumped = this.enemy.attackHeight === 'low' && this.player.height > TUNING.jumpClearance;

    if (inReach && this.player.state === 'parry') {
      this.streak += 1;
      this.player.setState('ready');
      this.enemy.setState('stunned', TUNING.enemyStunMs);
      this.say('PARRY!');
    } else if (!inReach || ducked || jumped) {
      // The thrust hit thin air, so the opponent is briefly open.
      this.enemy.setState('stunned', TUNING.dodgeOpeningMs);
      this.say('Dodged!');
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
