import Phaser from 'phaser';
import type { AlienConfig, DamageType } from '../data/types';

export class Projectile {
  readonly gameObject: Phaser.GameObjects.Image;
  readonly velocity: Phaser.Math.Vector2;
  readonly damage: number;
  readonly damageType: DamageType;
  readonly knockback: number;
  active = true;
  private remainingMs: number;
  readonly previous = new Phaser.Math.Vector2();

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    direction: Phaser.Math.Vector2,
    config: AlienConfig,
  ) {
    this.gameObject = scene.add.image(x, y - 30, config.projectileTexture).setScale(2);
    this.previous.set(x, y - 30);
    this.velocity = direction.clone().normalize().scale(config.projectileSpeed);
    this.damage = config.attackDamage;
    this.damageType = config.damageType;
    this.knockback = config.knockback;
    this.remainingMs = config.projectileLifetimeMs;
  }

  update(deltaMs: number, worldBounds: Phaser.Geom.Rectangle): void {
    if (!this.active) return;
    this.previous.set(this.gameObject.x, this.gameObject.y);
    this.remainingMs -= deltaMs;
    const seconds = deltaMs / 1000;
    this.gameObject.x += this.velocity.x * seconds;
    this.gameObject.y += this.velocity.y * seconds;
    this.gameObject.setFlipX(this.velocity.x < 0);
    this.gameObject.setDepth(this.gameObject.y + 30);
    if (this.remainingMs <= 0 || !worldBounds.contains(this.gameObject.x, this.gameObject.y)) {
      this.destroy();
    }
  }

  destroy(): void {
    if (!this.active) return;
    this.active = false;
    this.gameObject.destroy();
  }
}
