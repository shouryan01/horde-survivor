import Phaser from 'phaser';
import { getDamageMultiplier } from '../data/damageMatrix';
import { ALIENS, HEATBLAST } from '../data/aliens';
import { PLANT_BRUTE } from '../data/enemies';
import { Enemy } from '../entities/Enemy';
import { FireRing } from '../entities/FireRing';
import { Pickup } from '../entities/Pickup';
import { Player } from '../entities/Player';
import { Projectile } from '../entities/Projectile';
import { SpriteFactory } from '../systems/SpriteFactory';
import { WaveManager } from '../systems/WaveManager';
import { createArenaArt } from '../systems/ArenaArt';
import type { DamageType } from '../data/types';

const WORLD_SIZE = 2400;
const VIEW_WIDTH = 480;
const VIEW_HEIGHT = 320;

export class GameScene extends Phaser.Scene {
  readonly worldBounds = new Phaser.Geom.Rectangle(0, 0, WORLD_SIZE, WORLD_SIZE);
  player!: Player;
  kills = 0;
  charge = 0;
  gameOver = false;
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private pickups: Pickup[] = [];
  private fireRings: FireRing[] = [];
  private readonly waves = new WaveManager();
  private moveKeys!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private attackTimerMs = 0;
  private hitStopMs = 0;
  private switchGuardMs = 0;
  private trailTimerMs = 0;
  private afterimageTimerMs = 0;
  alienIndex = 0;

  constructor() {
    super('GameScene');
  }

  preload(): void {
    SpriteFactory.preload(this);
  }

  create(): void {
    this.enemies = [];
    this.projectiles = [];
    this.pickups = [];
    this.fireRings = [];
    this.kills = 0;
    this.charge = 0;
    this.gameOver = false;
    this.attackTimerMs = 0;
    this.hitStopMs = 0;
    this.switchGuardMs = 0;
    this.alienIndex = 0;
    this.waves.reset();
    createArenaArt(this, WORLD_SIZE);

    this.player = new Player(this, WORLD_SIZE / 2, WORLD_SIZE / 2, HEATBLAST);
    const camera = this.cameras.main;
    camera.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    camera.setZoom(0.5);
    camera.startFollow(this.player, true, 0.1, 0.1);

    this.cursors = this.input.keyboard!.createCursorKeys();
    const keyboard = this.input.keyboard!;
    this.moveKeys = {
      W: keyboard.addKey('W'),
      A: keyboard.addKey('A'),
      S: keyboard.addKey('S'),
      D: keyboard.addKey('D'),
    };
    keyboard.addKey('SPACE').on(Phaser.Input.Keyboard.Events.DOWN, () => {
      if (!this.gameOver && this.player.startDash(this.movementDirection())) {
        this.fireRings.push(new FireRing(this, this.player.x, this.player.y, this.player.config));
        this.cameras.main.shake(140, 0.006);
        this.burst(this.player.x, this.player.y - 8, [this.player.config.trailColor, 0xfff1b5], 14, 260, 6);
      }
    });
    ['ONE', 'TWO'].forEach((name, index) => {
      keyboard.addKey(name).on(Phaser.Input.Keyboard.Events.DOWN, () => this.switchAlien(index));
    });
    keyboard.addKey('Q').on(Phaser.Input.Keyboard.Events.DOWN, () => this.switchAlien(this.alienIndex - 1));
    keyboard.addKey('E').on(Phaser.Input.Keyboard.Events.DOWN, () => this.switchAlien(this.alienIndex + 1));
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, (_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      this.switchAlien(this.alienIndex + Math.sign(dy));
    });
    for (const key of ['R', 'ENTER']) {
      keyboard.addKey(key).on(Phaser.Input.Keyboard.Events.DOWN, () => {
        if (this.gameOver) this.restartRun();
      });
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
    if (!this.scene.isActive('HudScene')) {
      this.scene.launch('HudScene');
    }
  }

  update(_time: number, deltaMs: number): void {
    if (this.gameOver) return;
    deltaMs = Math.min(deltaMs, 50);
    if (this.hitStopMs > 0) {
      this.hitStopMs -= deltaMs;
      return;
    }
    this.switchGuardMs = Math.max(0, this.switchGuardMs - deltaMs);

    const direction = this.movementDirection();

    this.player.updateMovement(direction, deltaMs, this.worldBounds);
    this.spawnAfterimage(deltaMs);
    this.attackTimerMs -= deltaMs;
    this.autoAttack();

    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      enemy.updateChase(this.player, deltaMs, this.worldBounds);
      if (Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y) < 40) {
        if (this.player.takeDamage(enemy.config.contactDamage)) {
          this.showFloatingText(this.player.x, this.player.y - 70, `-${enemy.config.contactDamage}`, '#ff7474');
          this.cameras.main.shake(180, 0.01);
          this.cameras.main.flash(120, 255, 60, 40);
          this.hitStopMs = 70;
          this.burst(this.player.x, this.player.y - 30, [0xff7474, 0xfff1b5], 8, 200, 4);
        }
      }
    }

    this.separateEnemies(deltaMs);
    this.updateProjectiles(deltaMs);
    this.updateFireRings(deltaMs);
    this.updatePickups(deltaMs);
    this.waves.update(deltaMs, this.enemies.length, this.cameras.main, this.worldBounds, (x, y) => {
      this.spawnEnemy(x, y);
    });

    this.enemies = this.enemies.filter((enemy) => enemy.active);
    this.projectiles = this.projectiles.filter((projectile) => projectile.active);
    this.pickups = this.pickups.filter((pickup) => pickup.active);
    this.fireRings = this.fireRings.filter((ring) => ring.active);
    if (this.player.health <= 0) this.endGame();
  }

  restartRun(): void {
    this.scene.restart();
  }

  get survivalSeconds(): number {
    return this.waves.survivalSeconds;
  }

  get wave(): number {
    return this.waves.wave;
  }

  spawnEnemy(x: number, y: number): Enemy {
    const enemy = new Enemy(this, x, y, PLANT_BRUTE);
    this.enemies.push(enemy);
    return enemy;
  }

  private movementDirection(): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(
      Number(this.moveKeys.D.isDown || this.cursors.right.isDown) -
        Number(this.moveKeys.A.isDown || this.cursors.left.isDown),
      Number(this.moveKeys.S.isDown || this.cursors.down.isDown) -
        Number(this.moveKeys.W.isDown || this.cursors.up.isDown),
    );
  }

  private autoAttack(): void {
    if (this.attackTimerMs > 0) return;
    const target = this.enemies.reduce<Enemy | undefined>((nearest, enemy) => {
      if (!enemy.active) return nearest;
      if (!nearest) return enemy;
      return Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y) <
        Phaser.Math.Distance.Between(this.player.x, this.player.y, nearest.x, nearest.y)
        ? enemy
        : nearest;
    }, undefined);
    const pointer = this.input.activePointer;
    let direction: Phaser.Math.Vector2;
    if (pointer.leftButtonDown()) {
      const aim = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      direction = new Phaser.Math.Vector2(aim.x - this.player.x, aim.y - (this.player.y - 30));
    } else if (target &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y) < this.attackRange()) {
      direction = new Phaser.Math.Vector2(target.x - this.player.x, target.y + target.config.hitY - this.player.y + 30);
    } else {
      return;
    }
    if (direction.lengthSq() < 1) direction.copy(this.player.currentFacing);
    const config = this.player.config;
    const baseAngle = direction.angle();
    for (let i = 0; i < config.projectileCount; i += 1) {
      const offset = config.projectileCount === 1
        ? 0
        : Phaser.Math.DegToRad(config.spreadDegrees * (i / (config.projectileCount - 1) - 0.5) * 2);
      this.projectiles.push(new Projectile(
        this, this.player.x, this.player.y,
        new Phaser.Math.Vector2(Math.cos(baseAngle + offset), Math.sin(baseAngle + offset)), config,
      ));
    }
    this.burst(
      this.player.x + Math.cos(baseAngle) * 30, this.player.y - 30 + Math.sin(baseAngle) * 20,
      [config.trailColor, 0xfff1b5], 4, 140, 4,
    );
    this.player.currentFacing.copy(direction.normalize());
    this.attackTimerMs = config.attackCooldown;
  }

  private attackRange(): number {
    const config = this.player.config;
    return config.projectileSpeed * config.projectileLifetimeMs / 1000 * 0.85;
  }

  private updateProjectiles(deltaMs: number): void {
    this.trailTimerMs -= deltaMs;
    const emitTrail = this.trailTimerMs <= 0;
    if (emitTrail) this.trailTimerMs = 36;
    for (const projectile of this.projectiles) {
      projectile.update(deltaMs, this.worldBounds);
      if (!projectile.active) continue;
      if (emitTrail) {
        this.burst(projectile.gameObject.x, projectile.gameObject.y, [this.player.config.trailColor], 1, 30, 4, 260);
      }

      const path = new Phaser.Geom.Line(
        projectile.previous.x, projectile.previous.y, projectile.gameObject.x, projectile.gameObject.y,
      );
      const target = this.enemies.find(
        (enemy) =>
          enemy.active &&
          Phaser.Geom.Intersects.LineToCircle(
            path, new Phaser.Geom.Circle(enemy.x, enemy.y + enemy.config.hitY, enemy.config.radius + 8),
          ),
      );
      if (!target) continue;

      this.damageEnemy(target, projectile.damage, projectile.damageType, projectile.previous, projectile.knockback);
      this.burst(projectile.gameObject.x, projectile.gameObject.y, [this.player.config.trailColor, 0xfff1b5], 6, 190, 4);
      projectile.destroy();
    }
  }

  private updatePickups(deltaMs: number): void {
    for (const pickup of this.pickups) {
      pickup.update(deltaMs);
      if (Phaser.Math.Distance.Between(pickup.x, pickup.y, this.player.x, this.player.y) < 42) {
        pickup.destroy();
        this.charge += 1;
        this.burst(pickup.x, pickup.y - 10, [0x79ff9a, 0xe2ecd3], 8, 160, 4);
        this.showFloatingText(this.player.x, this.player.y - 80, 'OMNITRIX +1', '#79ff9a');
      }
    }
  }

  private updateFireRings(deltaMs: number): void {
    for (const ring of this.fireRings) {
      ring.update(deltaMs);
      if (!ring.active) continue;
      for (const enemy of this.enemies) {
        if (!enemy.active || ring.hitEnemies.has(enemy)) continue;
        const dx = (enemy.x - ring.x) / ring.config.dash.radius;
        const dy = (enemy.y - ring.y) / (ring.config.dash.radius * 0.625);
        if (dx * dx + dy * dy > 1) continue;
        ring.hitEnemies.add(enemy);
        this.damageEnemy(enemy, ring.config.dash.damage, ring.config.damageType, ring, ring.config.knockback * 1.2);
      }
    }
  }

  private damageEnemy(
    enemy: Enemy, amount: number, type: DamageType, from: { x: number; y: number }, knockback: number,
  ): void {
    const multiplier = getDamageMultiplier(type, enemy.config.resistances);
    if (multiplier === 0) {
      this.showFloatingText(enemy.x, enemy.y - 50, 'IMMUNE', '#c9e8ff');
      return;
    }
    enemy.takeDamage(amount * multiplier, from.x, from.y, knockback);
    const weak = multiplier > 1;
    this.showFloatingText(
      enemy.x, enemy.y - 50, `${weak ? 'WEAK ' : ''}${Math.round(amount * multiplier)}`,
      weak ? '#ffdf62' : '#ffffff',
    );
    if (weak) this.cameras.main.shake(70, 0.004);
    if (enemy.health <= 0) this.killEnemy(enemy);
  }

  private separateEnemies(deltaMs: number): void {
    const push = deltaMs / 1000 * 24;
    for (let i = 0; i < this.enemies.length; i += 1) {
      const a = this.enemies[i];
      if (!a.active) continue;
      for (let j = i + 1; j < this.enemies.length; j += 1) {
        const b = this.enemies[j];
        if (!b.active) continue;
        const distance = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (distance >= a.config.radius + b.config.radius) continue;
        const dx = distance > 0 ? (a.x - b.x) / distance : 1;
        const dy = distance > 0 ? (a.y - b.y) / distance : 0;
        a.x = Phaser.Math.Clamp(a.x + dx * push, 30, WORLD_SIZE - 30);
        a.y = Phaser.Math.Clamp(a.y + dy * push, 30, WORLD_SIZE - 30);
        b.x = Phaser.Math.Clamp(b.x - dx * push, 30, WORLD_SIZE - 30);
        b.y = Phaser.Math.Clamp(b.y - dy * push, 30, WORLD_SIZE - 30);
        a.setDepth(a.y);
        b.setDepth(b.y);
      }
    }
  }

  private killEnemy(enemy: Enemy): void {
    if (!enemy.active) return;
    const x = enemy.x;
    const y = enemy.y;
    const colors = enemy.config.deathColors;
    enemy.destroy();
    this.kills += 1;
    this.pickups.push(new Pickup(this, x, y));
    this.burst(x, y + enemy.config.bodyY, [...colors, 0xfff1b5], 16, 280, 6);
    this.hitStopMs = Math.max(this.hitStopMs, 40);
    this.cameras.main.shake(90, 0.005);
  }

  private switchAlien(requested: number): void {
    const index = Phaser.Math.Wrap(requested, 0, ALIENS.length);
    if (this.gameOver || index === this.alienIndex || this.switchGuardMs > 0) return;
    this.alienIndex = index;
    this.switchGuardMs = 400;
    this.player.switchAlien(ALIENS[index]);
    this.cameras.main.flash(140, 100, 255, 140);
    const pulse = this.add.circle(this.player.x, this.player.y - 30, 12, 0x79ff9a, 0.7)
      .setDepth(100_000);
    this.tweens.add({
      targets: pulse, scale: 6, alpha: 0, duration: 320, onComplete: () => pulse.destroy(),
    });
    this.burst(this.player.x, this.player.y - 30, [0x79ff9a, 0xe2ecd3], 16, 240, 6);
    this.showFloatingText(this.player.x, this.player.y - 80, ALIENS[index].name, '#79ff9a');
  }

  private spawnAfterimage(deltaMs: number): void {
    if (!this.player.isDashing) return;
    this.afterimageTimerMs -= deltaMs;
    if (this.afterimageTimerMs > 0) return;
    this.afterimageTimerMs = 35;
    const source = this.player.afterimageSource;
    const ghost = this.add.image(this.player.x, this.player.y + source.y, source.texture.key)
      .setScale(2).setFlipX(source.flipX).setTint(this.player.config.trailColor).setAlpha(0.6)
      .setDepth(this.player.y - 1);
    this.tweens.add({ targets: ghost, alpha: 0, duration: 260, onComplete: () => ghost.destroy() });
  }

  private burst(
    x: number, y: number, colors: readonly number[], count: number, speed: number, size: number,
    duration = 420,
  ): void {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = speed * (0.3 + Math.random() * 0.4) * (duration / 1000);
      const square = this.add.rectangle(x, y, size, size, Phaser.Utils.Array.GetRandom([...colors]))
        .setDepth(100_000);
      this.tweens.add({
        targets: square,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance * 0.7 + 18,
        alpha: 0,
        scale: 0.3,
        duration: duration * (0.7 + Math.random() * 0.4),
        onComplete: () => square.destroy(),
      });
    }
  }

  private showFloatingText(x: number, y: number, message: string, color: string): void {
    const text = this.add.bitmapText(x, y, 'pixel', message, 16)
      .setTint(Phaser.Display.Color.HexStringToColor(color).color)
      .setDropShadow(2, 2, 0x131d29, 1).setOrigin(0.5).setDepth(100_000).setScale(1.6);
    this.tweens.add({ targets: text, scale: 1, duration: 120 });
    this.tweens.add({
      targets: text,
      y: y - 34,
      alpha: 0,
      delay: 120,
      duration: 600,
      onComplete: () => text.destroy(),
    });
  }

  private endGame(): void {
    this.gameOver = true;
  }

  private cleanup(): void {
    this.input.keyboard?.removeCapture([
      'W', 'A', 'S', 'D', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'SPACE', 'SHIFT', 'R', 'ENTER',
    ]);
  }
}

export { VIEW_HEIGHT, VIEW_WIDTH, WORLD_SIZE };
