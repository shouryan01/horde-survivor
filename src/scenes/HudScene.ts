import Phaser from 'phaser';
import { GameScene, VIEW_HEIGHT, VIEW_WIDTH } from './GameScene';

const COLORS = {
  ink: 0x131d29, panel: 0x263b3c, rim: 0x708b76, cream: 0xe4e1b6,
  green: 0xb8d477, orange: 0xffce62,
};

export class HudScene extends Phaser.Scene {
  private gameScene!: GameScene;
  private healthFill!: Phaser.GameObjects.Rectangle;
  private healthText!: Phaser.GameObjects.BitmapText;
  private timerText!: Phaser.GameObjects.BitmapText;
  private killsText!: Phaser.GameObjects.BitmapText;
  private chargeText!: Phaser.GameObjects.BitmapText;
  private abilityText!: Phaser.GameObjects.BitmapText;
  private portraitBody!: Phaser.GameObjects.Image;
  private portraitCrest!: Phaser.GameObjects.Image;
  private nameText!: Phaser.GameObjects.BitmapText;
  private tagText!: Phaser.GameObjects.BitmapText;
  private shownAlien = '';
  private gameOverPanel!: Phaser.GameObjects.Container;
  private resultsText!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('HudScene');
  }

  private label(x: number, y: number, text: string, size = 8, tint = COLORS.cream): Phaser.GameObjects.BitmapText {
    return this.add.bitmapText(x, y, 'pixel', text, size)
      .setTint(tint).setDropShadow(1, 1, COLORS.ink, 1);
  }

  private panel(x: number, y: number, width: number, height: number): Phaser.GameObjects.Graphics {
    const frame = this.add.graphics();
    frame.fillStyle(COLORS.ink).fillRect(x + 2, y + 2, width, height);
    frame.fillStyle(COLORS.rim).fillRect(x, y, width, height);
    frame.fillStyle(COLORS.ink).fillRect(x + 1, y + 1, width - 2, height - 2);
    frame.fillStyle(COLORS.panel).fillRect(x + 3, y + 3, width - 6, height - 6);
    frame.fillStyle(COLORS.cream);
    for (const px of [x, x + width - 2]) {
      for (const py of [y, y + height - 2]) frame.fillRect(px, py, 2, 2);
    }
    return frame;
  }

  create(): void {
    this.gameScene = this.scene.get<GameScene>('GameScene');
    this.panel(10, 10, 156, 54);
    this.add.rectangle(15, 15, 38, 44, COLORS.ink).setOrigin(0);
    this.portraitCrest = this.add.image(34, 21, 'heatblast-flame-a');
    this.portraitBody = this.add.image(34, 39, 'heatblast-body');
    this.nameText = this.label(61, 18, 'EMBERON', 8, COLORS.orange);
    this.tagText = this.label(61, 29, '01 / FIRE', 8, 0x8fa798);
    this.add.rectangle(61, 41, 96, 7, COLORS.ink).setOrigin(0);
    this.healthFill = this.add.rectangle(62, 42, 94, 5, COLORS.green).setOrigin(0);
    this.healthText = this.label(61, 52, '');

    this.panel(184, 10, 112, 48);
    this.timerText = this.label(VIEW_WIDTH / 2, 18, '', 16).setOrigin(0.5, 0);
    this.killsText = this.label(VIEW_WIDTH / 2, 41, '').setOrigin(0.5, 0);
    this.panel(350, 10, 120, 44);
    this.add.image(365, 33, 'omnitrix-charge');
    this.chargeText = this.label(382, 20, '', 8, COLORS.green).setLineSpacing(5);

    this.panel(20, VIEW_HEIGHT - 35, VIEW_WIDTH - 40, 25);
    this.label(VIEW_WIDTH / 2, VIEW_HEIGHT - 27, 'WASD MOVE  SPACE ABILITY  1-2/Q/E SWITCH  CLICK AIM', 8)
      .setOrigin(0.5, 0);
    this.abilityText = this.label(VIEW_WIDTH / 2, VIEW_HEIGHT - 51, '', 8, COLORS.orange).setOrigin(0.5, 0);

    const shade = this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, COLORS.ink, 0.88);
    const frame = this.panel(-150, -91, 300, 184);
    const title = this.label(0, -68, 'GAME OVER', 24, COLORS.orange).setOrigin(0.5);
    this.resultsText = this.label(0, -15, '', 8).setCenterAlign().setLineSpacing(7).setOrigin(0.5);
    const buttonFrame = this.add.rectangle(0, 29, 150, 25, COLORS.green)
      .setStrokeStyle(2, COLORS.cream).setName('restart-button').setInteractive({ useHandCursor: true });
    const buttonText = this.label(0, 29, 'RESTART RUN', 8, COLORS.ink).setOrigin(0.5).setDropShadow();
    buttonFrame.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.gameScene.restartRun());
    const hint = this.label(0, 64, '[R] / [ENTER]', 8, 0x8fa798).setOrigin(0.5);
    this.gameOverPanel = this.add.container(
      VIEW_WIDTH / 2, VIEW_HEIGHT / 2,
      [shade, frame, title, this.resultsText, buttonFrame, buttonText, hint],
    ).setName('game-over-panel').setDepth(10_000).setVisible(false);
  }

  update(): void {
    const player = this.gameScene.player;
    if (this.shownAlien !== player.config.id) {
      this.shownAlien = player.config.id;
      const config = player.config;
      const bodyHeight = this.textures.getFrame(config.bodyTexture).height;
      this.portraitBody.setTexture(config.bodyTexture).setY(56 - bodyHeight / 2);
      this.portraitCrest.setTexture(config.crestTextures[0])
        .setY(56 - bodyHeight - this.textures.getFrame(config.crestTextures[0]).height / 2 + 5);
      this.nameText.setText(config.name);
      this.tagText.setText(config.portraitTag);
    }
    this.portraitCrest.setTexture(player.config.crestTextures[Math.floor(this.time.now / 100) % 2]);
    const fraction = Math.max(0, player.health / player.config.maxHealth);
    this.healthFill.setDisplaySize(Math.round(94 * fraction), 5);
    this.healthFill.setFillStyle(fraction < 0.3 ? 0xdb4d2e : fraction < 0.6 ? COLORS.orange : COLORS.green);
    this.healthText.setText(`HP ${player.health}/${player.config.maxHealth}`);
    const seconds = this.gameScene.survivalSeconds;
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    this.timerText.setText(time);
    this.killsText.setText(`${this.gameScene.kills} KILLS`);
    this.chargeText.setText(`WAVE ${String(this.gameScene.wave).padStart(2, '0')}\nCHARGE ${this.gameScene.charge}`);
    this.abilityText.setText(player.dashCooldown > 0
      ? `[SPACE] ${player.config.abilityName} ${(player.dashCooldown / 1000).toFixed(1)}S`
      : `[SPACE] ${player.config.abilityName} READY`);
    this.gameOverPanel.setVisible(this.gameScene.gameOver);
    if (this.gameScene.gameOver) {
      this.resultsText.setText(
        `SURVIVED ${time}   ${this.gameScene.kills} KILLS\nOMNITRIX CHARGE ${this.gameScene.charge}`,
      );
    }
  }
}
