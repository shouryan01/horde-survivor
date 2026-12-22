# Horde Survivor

Phase 1 prototype: Emberon (fire) versus Plant Brutes in a 2400 x 2400 arena, with Tidehorn (water) as a second alien to switch to. Press **1 / 2**, **Q / E** or the mouse wheel to switch aliens.
Built with Phaser 4.3, TypeScript and Vite. Original pixel-art PNGs and a
hand-drawn bitmap font live in `public/assets/pixel`. The 480 x 320 framebuffer
uses nearest-neighbor, whole-number scaling for a crisp 16-bit-style look.
There are no external asset downloads.

```sh
npm install
npm run dev
```

Move with **WASD / arrow keys**. Fireballs automatically target nearby enemies;
**hold the left mouse button** to aim manually instead. **Space** triggers a
short flame dash and leaves a damaging ground ring. Collect green Omnitrix
charges from defeated enemies. Plant Brutes take **1.5x fire damage**.

On game over, click **Restart Run** or press **R / Enter**.

`npm run build` checks TypeScript and builds to `dist`.
`npm test` runs the Phase 1 browser regressions. On Windows, tests use installed
Microsoft Edge; elsewhere, run `npx playwright install chromium` first.
Browser screenshots are saved to `test-results`.

`npm run assets` rebuilds the art from the editable pixel drawing source in
`scripts/generate-pixel-assets.mjs`, including `public/assets/pixel/asset-sheet.png`.
Normal development and builds use the checked-in PNGs without regeneration.
