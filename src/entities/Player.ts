import Phaser from 'phaser';
import type { AlienConfig } from '../data/types';

export class Player extends Phaser.GameObjects.Container {
  config: AlienConfig;
  health: number;
  invulnerabilityMs = 0;
  private readonly shadowSprite: Phaser.GameObjects.Image;
  private readonly bodySprite: Phaser.GameObjects.Image;
  private readonly flameSprite: Phaser.GameObjects.Image;
  private animationTime = 0;
  private dashTime = 0;
  private dashDirection = new Phaser.Math.Vector2(1, 0);
  private dashCooldownMs = 0;
  private readonly facing = new Phaser.Math.Vector2(1, 0);

  constructor(scene: Phaser.Scene, x: number, y: number, config: AlienConfig) {
    super(scene, x, y);
    this.config = config;
    this.health = config.maxHealth;

    this.shadowSprite = scene.add.image(0, 2, config.shadowTexture).setScale(2).setAlpha(0.7);
    this.bodySprite = scene.add.image(0, config.bodyY, config.bodyTexture).setScale(2);
    this.flameSprite = scene.add.image(0, config.crestY, config.crestTextures[0]).setScale(2);
    this.add([this.shadowSprite, this.flameSprite, this.bodySprite]);
    scene.add.existing(this);
    this.setSize(44, 32);
    this.setDepth(y);
  }

  get afterimageSource(): Phaser.GameObjects.Image {
    return this.bodySprite;
  }

  switchAlien(config: AlienConfig): void {
    const fraction = this.health / this.config.maxHealth;
    this.config = config;
    this.health = Math.max(1, Math.round(config.maxHealth * fraction));
    this.shadowSprite.setTexture(config.shadowTexture);
    this.bodySprite.setTexture(config.bodyTexture);
    this.dashTime = 0;
    this.dashCooldownMs = 0;
  }

  get isDashing(): boolean {
    return this.dashTime > 0;
  }

  get currentFacing(): Phaser.Math.Vector2 {
    return this.facing;
  }

  get dashCooldown(): number {
    return this.dashCooldownMs;
  }

  updateMovement(direction: Phaser.Math.Vector2, deltaMs: number, bounds: Phaser.Geom.Rectangle): void {
    const seconds = deltaMs / 1000;
    this.animationTime += deltaMs;
    this.invulnerabilityMs = Math.max(0, this.invulnerabilityMs - deltaMs);
    this.dashCooldownMs = Math.max(0, this.dashCooldownMs - deltaMs);

    if (direction.lengthSq() > 0) {
      direction.normalize();
      this.facing.copy(direction);
    }

    const speed = this.isDashing ? this.config.dash.speed : this.config.moveSpeed;
    const movement = this.isDashing ? this.dashDirection : direction;
    this.x = Phaser.Math.Clamp(this.x + movement.x * speed * seconds, 32, bounds.width - 32);
    this.y = Phaser.Math.Clamp(this.y + movement.y * speed * seconds, 90, bounds.height - 32);
    this.setDepth(this.y);
    this.dashTime = Math.max(0, this.dashTime - deltaMs);

    const bob = Math.round(Math.sin(this.animationTime / (direction.lengthSq() > 0 ? 70 : 180))) * 2;
    this.bodySprite.y = this.config.bodyY + bob;
    this.flameSprite.y = this.config.crestY + bob;
    this.flameSprite.setTexture(this.config.crestTextures[Math.floor(this.animationTime / 100) % 2]);
    this.bodySprite.setFlipX(this.facing.x < -0.15);
    this.flameSprite.setFlipX(this.facing.x < -0.15);

    if (this.invulnerabilityMs > 0) {
      this.setAlpha(Math.floor(this.invulnerabilityMs / 90) % 2 === 0 ? 0.45 : 1);
    } else {
      this.setAlpha(1);
    }
  }

  startDash(direction: Phaser.Math.Vector2): boolean {
    if (this.dashCooldownMs > 0) {
      return false;
    }

    this.dashDirection.copy(direction.lengthSq() > 0 ? direction : this.facing).normalize();
    this.dashTime = this.config.dash.duration;
    this.dashCooldownMs = this.config.dash.cooldown;
    return true;
  }

  takeDamage(amount: number): boolean {
    if (this.invulnerabilityMs > 0) {
      return false;
    }

    this.health = Math.max(0, this.health - amount);
    this.invulnerabilityMs = 900;
    return true;
  }
}
