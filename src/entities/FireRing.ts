import Phaser from 'phaser';
import type { AlienConfig } from '../data/types';
import type { Enemy } from './Enemy';

export class FireRing {
  readonly graphic: Phaser.GameObjects.Image;
  readonly hitEnemies = new Set<Enemy>();
  readonly config: AlienConfig;
  private remainingMs: number;
  active = true;

  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, config: AlienConfig) {
    this.config = config;
    this.remainingMs = config.dash.ringDuration;
    this.graphic = scene.add.image(x, y, config.dash.ringTextures[0]).setScale(2).setDepth(-10);
  }

  update(deltaMs: number): void {
    this.remainingMs -= deltaMs;
    this.graphic.setTexture(this.config.dash.ringTextures[Math.floor(this.remainingMs / 100) % 2]);
    this.graphic.setAlpha(Math.min(1, this.remainingMs / 250));
    if (this.remainingMs <= 0) {
      this.active = false;
      this.graphic.destroy();
    }
  }
}
