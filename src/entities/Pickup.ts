import Phaser from 'phaser';

export class Pickup {
  readonly gameObject: Phaser.GameObjects.Image;
  active = true;
  private phase = Math.random() * Math.PI * 2;
  readonly x: number;
  readonly y: number;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.gameObject = scene.add.image(x, y - 9, 'omnitrix-charge').setScale(2).setName('omnitrix-charge');
    this.gameObject.setDepth(y);
  }

  update(deltaMs: number): void {
    this.phase += deltaMs / 180;
    this.gameObject.y = this.y - 10 + Math.round(Math.sin(this.phase)) * 2;
  }

  destroy(): void {
    if (!this.active) return;
    this.active = false;
    this.gameObject.destroy();
  }
}
