import Phaser from 'phaser';

export class WaveManager {
  elapsedMs = 0;
  private spawnTimerMs = 600;

  reset(): void {
    this.elapsedMs = 0;
    this.spawnTimerMs = 600;
  }

  update(
    deltaMs: number,
    aliveEnemies: number,
    camera: Phaser.Cameras.Scene2D.Camera,
    worldBounds: Phaser.Geom.Rectangle,
    spawn: (x: number, y: number) => void,
  ): void {
    this.elapsedMs += deltaMs;
    this.spawnTimerMs -= deltaMs;
    const maximumEnemies = Math.min(60, 12 + Math.floor(this.elapsedMs / 8000));
    if (this.spawnTimerMs > 0 || aliveEnemies >= maximumEnemies) return;

    const position = this.offscreenPosition(camera, worldBounds);
    if (position) spawn(...position);
    this.spawnTimerMs = Math.max(230, 900 - this.elapsedMs * 0.004);
  }

  get survivalSeconds(): number {
    return Math.floor(this.elapsedMs / 1000);
  }

  get wave(): number {
    return 1 + Math.floor(this.elapsedMs / 30_000);
  }

  private offscreenPosition(
    camera: Phaser.Cameras.Scene2D.Camera,
    bounds: Phaser.Geom.Rectangle,
  ): [number, number] | undefined {
    const view = camera.worldView;
    const margin = 96;

    const candidates: [number, number][] = [];
    for (let i = 0; i < 12; i += 1) {
      const x = Phaser.Math.Between(Math.max(36, view.left), Math.min(bounds.right - 36, view.right));
      const y = Phaser.Math.Between(Math.max(36, view.top), Math.min(bounds.bottom - 36, view.bottom));
      candidates.push(
        [x, view.top - margin], [x, view.bottom + margin],
        [view.left - margin, y], [view.right + margin, y],
      );
    }
    const valid = candidates.filter(([x, y]) =>
      x >= 36 && x <= bounds.right - 36 && y >= 36 && y <= bounds.bottom - 36,
    );
    return valid[Math.floor(Math.random() * valid.length)];
  }
}
