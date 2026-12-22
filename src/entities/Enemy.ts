import Phaser from 'phaser';
import type { EnemyConfig } from '../data/types';

export class Enemy extends Phaser.GameObjects.Container {
  readonly config: EnemyConfig;
  health: number;
  private readonly bodySprite: Phaser.GameObjects.Image;
  private readonly flashSprite: Phaser.GameObjects.Image;
  private flashMs = 0;
  private squash = 0;
  private knockback = new Phaser.Math.Vector2();

  constructor(scene: Phaser.Scene, x: number, y: number, config: EnemyConfig) {
    super(scene, x, y);
    this.config = config;
    this.health = config.maxHealth;

    const shadow = scene.add.image(0, 2, config.shadowTexture).setScale(2);
    this.bodySprite = scene.add.image(0, config.bodyY, config.bodyTexture).setScale(2);
    this.flashSprite = scene.add.image(0, config.bodyY, config.flashTexture).setScale(2).setVisible(false);
    this.add([shadow, this.bodySprite, this.flashSprite]);
    scene.add.existing(this);
    this.setSize(58, 40);
    this.setDepth(y);
  }

  updateChase(target: { x: number; y: number }, deltaMs: number, worldBounds: Phaser.Geom.Rectangle): void {
    const seconds = deltaMs / 1000;
    const direction = new Phaser.Math.Vector2(target.x - this.x, target.y - this.y);
    if (direction.lengthSq() > 1) {
      direction.normalize();
    }
    this.x += (direction.x * this.config.moveSpeed + this.knockback.x) * seconds;
    this.y += (direction.y * this.config.moveSpeed + this.knockback.y) * seconds;
    this.x = Phaser.Math.Clamp(this.x, 30, worldBounds.width - 30);
    this.y = Phaser.Math.Clamp(this.y, 30, worldBounds.height - 30);
    this.knockback.scale(Math.max(0, 1 - seconds * 7));
    this.flashMs = Math.max(0, this.flashMs - deltaMs);
    this.flashSprite.setVisible(this.flashMs > 0);
    const bob = Math.round(Math.sin(this.scene.time.now / 110 + this.x * 0.03)) * 2;
    this.squash = Math.max(0, this.squash - seconds * 5);
    const stretchX = 2 + this.squash * 0.6;
    const stretchY = 2 - this.squash * 0.5;
    this.bodySprite.setScale(stretchX, stretchY);
    this.flashSprite.setScale(stretchX, stretchY);
    this.bodySprite.y = this.config.bodyY + bob;
    this.flashSprite.y = this.bodySprite.y;
    this.setDepth(this.y);
  }

  takeDamage(amount: number, fromX: number, fromY: number, knockback = 260): number {
    const damage = Math.min(this.health, amount);
    this.health = Math.max(0, this.health - amount);
    this.flashMs = 90;
    this.squash = 1;
    this.flashSprite.setVisible(true);
    this.knockback.set(this.x - fromX, this.y - fromY).normalize().scale(knockback);
    return damage;
  }
}
