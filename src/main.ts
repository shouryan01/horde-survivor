import Phaser from 'phaser';
import { GameScene, VIEW_HEIGHT, VIEW_WIDTH } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import './style.css';

export const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_WIDTH,
  height: VIEW_HEIGHT,
  backgroundColor: '#1b292c',
  disableContextMenu: true,
  scene: [GameScene, HudScene],
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    zoom: Phaser.Scale.MAX_ZOOM,
  },
  render: {
    pixelArt: true,
    roundPixels: true,
    antialias: false,
  },
});

game.scale.on(Phaser.Scale.Events.RESIZE, () => {
  if (game.scale.getMaxZoom() !== game.scale.zoom) game.scale.setMaxZoom();
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}
