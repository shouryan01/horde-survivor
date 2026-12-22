import { expect, test } from '@playwright/test';
import type Phaser from 'phaser';
import type { GameScene } from '../src/scenes/GameScene';
import type { Enemy } from '../src/entities/Enemy';
import { getDamageMultiplier } from '../src/data/damageMatrix';

test('damage scaling preserves immunity, resistance, normal hits and weakness', () => {
  expect(getDamageMultiplier('fire', { fire: 0 })).toBe(0);
  expect(getDamageMultiplier('ice', { ice: 0.5 })).toBe(0.5);
  expect(getDamageMultiplier('tech', {})).toBe(1);
  expect(getDamageMultiplier('fire', { fire: 1.5 }) * 18).toBe(27);
});

test.describe('Phase 1 browser gameplay', () => {
  let errors: string[];

  test.beforeEach(async ({ page }) => {
    errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.clock.install();
    await page.goto('/');
    await page.waitForFunction(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      return game.scene.isActive('HudScene');
    });
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });

  test('integer pixel scaling survives resizing and keeps mouse aim aligned', async ({ page }) => {
    for (const viewport of [{ width: 1200, height: 800 }, { width: 1600, height: 1000 }]) {
      await page.setViewportSize(viewport);
      await page.clock.runFor(100);
      const scaling = await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
        const rect = canvas.getBoundingClientRect();
        return {
          x: rect.width / canvas.width,
          y: rect.height / canvas.height,
          fits: rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight,
        };
      });
      expect(Number.isInteger(scaling.x)).toBe(true);
      expect(scaling.x).toBe(scaling.y);
      expect(scaling.fits).toBe(true);
    }
    await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      scene.spawnEnemy(scene.player.x - 190, scene.player.y);
    });
    const box = (await page.locator('canvas').boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.clock.runFor(600);
    await page.mouse.up();
    const aimedRight = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      return scene.children.list.some((child) =>
        child.type === 'Image' &&
        (child as Phaser.GameObjects.Image).texture.key === 'fireball' &&
        (child as Phaser.GameObjects.Image).x > scene.player.x,
      );
    });
    expect(aimedRight).toBe(true);
  });

  test('movement, smooth follow, occlusion ordering, boundaries and offscreen spawning', async ({ page }) => {
    const initial = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      scene.player.setPosition(1450, 940);
      return scene.player.y;
    });
    await page.clock.runFor(100);
    const behind = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      const prop = scene.children.list.find((child) =>
        child.name === 'arena-prop' && (child as Phaser.GameObjects.Image).x === 1450,
      ) as Phaser.GameObjects.Image;
      return scene.player.depth < prop.depth;
    });
    expect(behind).toBe(true);
    await page.keyboard.down('s');
    await page.clock.runFor(300);
    await page.keyboard.up('s');
    const moved = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      const prop = scene.children.list.find((child) =>
        child.name === 'arena-prop' && (child as Phaser.GameObjects.Image).x === 1450,
      ) as Phaser.GameObjects.Image;
      return {
        y: scene.player.y, depth: scene.player.depth, propDepth: prop.depth,
        cameraCenter: scene.cameras.main.worldView.centerY,
      };
    });
    expect(moved.y).toBeGreaterThan(initial + 50);
    expect(moved.depth).toBe(moved.y);
    expect(moved.depth).toBeGreaterThan(moved.propDepth);
    expect(moved.cameraCenter).toBeLessThan(moved.y);
    expect(moved.y - moved.cameraCenter).toBeLessThan(80);

    await page.keyboard.down('ArrowLeft');
    await page.keyboard.down('ArrowUp');
    await page.clock.runFor(10_000);
    await page.keyboard.up('ArrowLeft');
    await page.keyboard.up('ArrowUp');
    await page.clock.runFor(200);
    const edge = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      return {
        x: scene.player.x, y: scene.player.y,
        scrollX: scene.cameras.main.worldView.left, scrollY: scene.cameras.main.worldView.top,
      };
    });
    expect(edge.x).toBe(32);
    expect(edge.y).toBe(90);
    expect(edge.scrollX).toBe(0);
    expect(edge.scrollY).toBe(0);

    const spawns = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const wavesEntry = '/src/systems/WaveManager.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const { WaveManager }: typeof import('../src/systems/WaveManager') = await import(wavesEntry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      const manager = new WaveManager();
      const positions: { visible: boolean; inBounds: boolean }[] = [];
      const camera = scene.cameras.main;
      for (const [x, y] of [[0, 0], [1440, 0], [0, 1760], [1440, 1760], [720, 880]]) {
        camera.stopFollow().centerOn(x + 480, y + 320);
        camera.preRender();
        for (let i = 0; i < 20; i++) {
          manager.update(1000, 0, camera, scene.worldBounds, (spawnX, spawnY) => {
            positions.push({
              visible: spawnX > x - 80 && spawnX < x + 1040 &&
                spawnY > y - 80 && spawnY < y + 720,
              inBounds: scene.worldBounds.contains(spawnX, spawnY),
            });
          });
        }
      }
      return positions;
    });
    expect(spawns.length).toBe(100);
    expect(spawns.every((spawn) => !spawn.visible && spawn.inBounds)).toBe(true);
    await page.screenshot({ path: 'test-results/phase-one-world.png' });
  });

  test('natural waves enter the arena, chase and engage auto-fire without spawned fixtures', async ({ page }) => {
    await page.clock.runFor(14_000);
    const combat = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const enemyEntry = '/src/entities/Enemy.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const { Enemy }: typeof import('../src/entities/Enemy') = await import(enemyEntry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      const enemies = scene.children.list.filter((child) => child instanceof Enemy);
      return {
        kills: scene.kills,
        seconds: scene.survivalSeconds,
        enteredView: enemies.some((enemy) => scene.cameras.main.worldView.contains(enemy.x, enemy.y)),
        alive: !scene.gameOver,
      };
    });
    expect(combat.kills).toBeGreaterThan(0);
    expect(combat.seconds).toBeGreaterThanOrEqual(13);
    expect(combat.enteredView).toBe(true);
    expect(combat.alive).toBe(true);
    await page.screenshot({ path: 'test-results/phase-one-natural-combat.png' });
  });

  test('fireball weakness, hit flash, knockback, death and charge collection', async ({ page }) => {
    await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      scene.spawnEnemy(scene.player.x + 190, scene.player.y).setName('test-brute');
    });
    await page.clock.runFor(300);
    const hit = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      const enemy = scene.children.getByName('test-brute') as Enemy;
      return {
        health: enemy.health,
        flash: (enemy.list[2] as Phaser.GameObjects.Image).visible,
        weakText: scene.children.list.some((child) =>
          child.type === 'BitmapText' && (child as Phaser.GameObjects.BitmapText).text === 'WEAK 27',
        ),
        x: enemy.x,
      };
    });
    expect(hit.health).toBe(15);
    expect(hit.flash).toBe(true);
    expect(hit.weakText).toBe(true);
    expect(hit.x).toBeGreaterThan(1350);
    await page.clock.runFor(900);
    const killed = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      const orb = scene.children.getByName('omnitrix-charge') as Phaser.GameObjects.Image;
      if (orb) scene.player.setPosition(orb.x, orb.y + 9);
      return { kills: scene.kills, orb: Boolean(orb) };
    });
    expect(killed).toEqual({ kills: 1, orb: true });
    await page.clock.runFor(50);
    const charge = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      return (game.scene.getScene('GameScene') as GameScene).charge;
    });
    expect(charge).toBe(1);
  });

  test('alien switching swaps kit: Emberon fires one fireball, Tidehorn a three-bolt water spread', async ({ page }) => {
    await page.keyboard.press('2');
    await page.clock.runFor(100);
    const result = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      scene.spawnEnemy(scene.player.x + 190, scene.player.y);
      return scene.player.config.id;
    });
    expect(result).toBe('tidehorn');
    await page.clock.runFor(60);
    const bolts = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      return scene.children.list.filter((child) =>
        child.type === 'Image' && (child as Phaser.GameObjects.Image).texture.key === 'water-bolt',
      ).length;
    });
    expect(bolts).toBe(3);
    await page.clock.runFor(500);
    await page.keyboard.press('1');
    await page.clock.runFor(100);
    expect(await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      return (game.scene.getScene('GameScene') as GameScene).player.config.id;
    })).toBe('heatblast');
  });

  test('flame dash damages a pack and leaves a briefly active ground ring', async ({ page }) => {
    await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      scene.spawnEnemy(1260, 1200);
      scene.spawnEnemy(1200, 1250);
      scene.spawnEnemy(1140, 1200);
    });
    await page.keyboard.down('Space');
    await page.clock.runFor(50);
    await page.keyboard.up('Space');
    const dash = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      scene.spawnEnemy(1200, 1190);
      return { kills: scene.kills, dashing: scene.player.isDashing, cooldown: scene.player.dashCooldown };
    });
    expect(dash.kills).toBe(3);
    expect(dash.dashing).toBe(true);
    expect(dash.cooldown).toBeGreaterThan(2000);
    await page.clock.runFor(100);
    const ringKill = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      return (game.scene.getScene('GameScene') as GameScene).kills;
    });
    expect(ringKill).toBe(4);
    await page.screenshot({ path: 'test-results/phase-one-flame-dash.png' });
  });

  test('contact invulnerability and repeated button / keyboard restarts reset the run cleanly', async ({ page }) => {
    await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      const scene = game.scene.getScene('GameScene') as GameScene;
      for (let i = 0; i < 3; i++) scene.spawnEnemy(scene.player.x, scene.player.y);
    });
    await page.clock.runFor(100);
    const health = await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      return (game.scene.getScene('GameScene') as GameScene).player.health;
    });
    expect(health).toBe(88);
    await page.clock.runFor(300);
    expect(await page.evaluate(async () => {
      const entry = '/src/main.ts';
      const { game }: typeof import('../src/main') = await import(entry);
      return (game.scene.getScene('GameScene') as GameScene).player.health;
    })).toBe(88);

    for (const restart of ['button', 'Enter', 'r']) {
      await page.evaluate(async () => {
        const entry = '/src/main.ts';
        const { game }: typeof import('../src/main') = await import(entry);
        const scene = game.scene.getScene('GameScene') as GameScene;
        scene.player.health = 12;
        scene.player.invulnerabilityMs = 0;
        scene.spawnEnemy(scene.player.x, scene.player.y);
      });
      await page.clock.runFor(100);
      expect(await page.evaluate(async () => {
        const entry = '/src/main.ts';
        const { game }: typeof import('../src/main') = await import(entry);
        const scene = game.scene.getScene('GameScene') as GameScene;
        return scene.gameOver && scene.player.health === 0;
      })).toBe(true);
      if (restart === 'button') {
        await page.screenshot({ path: 'test-results/phase-one-game-over.png' });
        const canvas = page.locator('canvas');
        const box = (await canvas.boundingBox())!;
        await canvas.click({ position: { x: box.width / 2, y: box.height * (377 / 640) } });
      } else {
        await page.keyboard.press(restart);
      }
      await page.clock.runFor(100);
      const reset = await page.evaluate(async () => {
        const entry = '/src/main.ts';
        const { game }: typeof import('../src/main') = await import(entry);
        const scene = game.scene.getScene('GameScene') as GameScene;
        return {
          health: scene.player.health, kills: scene.kills, charge: scene.charge,
          gameOver: scene.gameOver, seconds: scene.survivalSeconds,
          huds: game.scene.getScenes(true).filter((active) => active.sys.settings.key === 'HudScene').length,
        };
      });
      expect(reset, `restart via ${restart}`).toEqual({ health: 100, kills: 0, charge: 0, gameOver: false, seconds: 0, huds: 1 });
    }
    await page.screenshot({ path: 'test-results/phase-one-playing.png' });
  });
});
