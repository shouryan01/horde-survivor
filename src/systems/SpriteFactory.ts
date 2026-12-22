import Phaser from 'phaser';

const TEXTURES = [
  'heatblast-body', 'heatblast-flame-a', 'heatblast-flame-b', 'heatblast-shadow',
  'tidehorn-body', 'tidehorn-crest-a', 'tidehorn-crest-b', 'water-bolt',
  'plant-brute', 'plant-brute-flash', 'plant-brute-shadow', 'fireball',
  'omnitrix-charge', 'arena-rock', 'arena-crate', 'ruin-pillar',
  'ground-0', 'ground-1', 'ground-2', 'ground-3', 'stone-path',
  'grass-tuft', 'wildflowers', 'pebbles', 'border-wall', 'omnitrix-sigil',
  'fire-ring-0', 'fire-ring-1', 'water-ring-0', 'water-ring-1',
];

export class SpriteFactory {
  static preload(scene: Phaser.Scene): void {
    for (const key of TEXTURES) {
      if (!scene.textures.exists(key)) scene.load.image(key, `assets/pixel/${key}.png`);
    }
    if (!scene.cache.bitmapFont.exists('pixel')) {
      scene.load.bitmapFont('pixel', 'assets/pixel/pixel-font.png', 'assets/pixel/pixel-font.xml');
    }
  }
}
