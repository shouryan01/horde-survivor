import Phaser from 'phaser';

export function createArenaArt(scene: Phaser.Scene, worldSize: number): void {
  const random = new Phaser.Math.RandomDataGenerator(['plumbers-ruins']);
  const tileSize = 64;
  for (let y = 0; y < worldSize; y += tileSize) {
    for (let x = 0; x < worldSize; x += tileSize) {
      const path = Math.abs(x + 32 - 1200) < 96 || Math.abs(y + 32 - 1200) < 64;
      const texture = path ? 'stone-path' : `ground-${random.between(0, 3)}`;
      scene.add.image(x, y, texture).setOrigin(0).setScale(2).setDepth(-1000);
    }
  }

  scene.add.image(1200, 1200, 'omnitrix-sigil').setScale(2).setDepth(-950);
  for (let i = 0; i < 450; i++) {
    const x = random.between(70, worldSize - 70);
    const y = random.between(70, worldSize - 70);
    if (Math.abs(x - 1200) < 135 || Math.abs(y - 1200) < 100) continue;
    const texture = random.pick(['grass-tuft', 'grass-tuft', 'pebbles', 'wildflowers']);
    scene.add.image(x, y, texture).setOrigin(0.5, 1).setScale(2).setDepth(-900);
  }

  const props: [number, number, string][] = [
    [890, 900, 'arena-rock'], [1450, 970, 'arena-crate'],
    [810, 1370, 'arena-crate'], [1510, 1530, 'arena-rock'],
    [1160, 720, 'arena-rock'], [1270, 1760, 'arena-crate'],
    [510, 1110, 'arena-rock'], [1840, 1230, 'arena-crate'],
    [960, 1040, 'ruin-pillar'], [1440, 1040, 'ruin-pillar'],
    [960, 1420, 'ruin-pillar'], [1440, 1420, 'ruin-pillar'],
    [760, 900, 'arena-rock'], [1550, 1460, 'arena-rock'],
    [1505, 980, 'arena-crate'], [770, 1405, 'arena-crate'],
  ];
  for (let i = 0; i < 38; i++) {
    const x = random.between(130, worldSize - 130), y = random.between(160, worldSize - 130);
    if (Math.abs(x - 1200) < 470 && Math.abs(y - 1200) < 460) continue;
    props.push([x, y, random.pick(['arena-rock', 'arena-crate', 'ruin-pillar'])]);
  }
  for (const [x, y, texture] of props) {
    scene.add.image(x, y, texture).setOrigin(0.5, 0.91).setScale(2).setDepth(y).setName('arena-prop');
  }

  for (let x = 0; x < worldSize; x += 64) {
    scene.add.image(x, 0, 'border-wall').setOrigin(0).setScale(2).setDepth(-800);
    scene.add.image(x, worldSize - 24, 'border-wall').setOrigin(0).setScale(2).setDepth(worldSize);
  }
  for (let y = 48; y < worldSize - 24; y += 48) {
    scene.add.image(-40, y, 'border-wall').setOrigin(0).setScale(2).setDepth(y);
    scene.add.image(worldSize - 24, y, 'border-wall').setOrigin(0).setScale(2).setDepth(y);
  }
}
