// Loading scene — shows progress while assets load.

import { BaseScene } from '../core/BaseScene';
import type { Game } from '../core/Game';
import { ASSET_PATHS } from '../utils/constants';

export class LoadingScene extends BaseScene {
  private game: Game;
  private progress = 0;
  private total = 0;
  private loaded = false;

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number, game: Game) {
    super(ctx, w, h);
    this.game = game;
  }

  enter() {
    this.loaded = false;
    this.progress = 0;

    // Build asset manifest from constants
    const assets: { key: string; path: string }[] = [];
    for (const [cls, path] of Object.entries(ASSET_PATHS.sprites.classes)) {
      assets.push({ key: `class_${cls}`, path });
    }
    for (const [proj, path] of Object.entries(ASSET_PATHS.sprites.projectiles)) {
      assets.push({ key: `proj_${proj}`, path });
    }
    for (const [boss, path] of Object.entries(ASSET_PATHS.sprites.bosses)) {
      assets.push({ key: `boss_${boss}`, path });
    }
    for (const [ui, path] of Object.entries(ASSET_PATHS.ui)) {
      assets.push({ key: `ui_${ui}`, path });
    }

    this.total = assets.length;
    this.game.assetLoader.setOnProgress((loaded, total) => {
      this.progress = loaded;
      this.total = total;
      if (loaded >= total && !this.loaded) {
        this.loaded = true;
        setTimeout(() => this.game.switchTo('mainmenu'), 500);
      }
    });

    this.game.assetLoader.load(assets);
  }

  render(ctx: CanvasRenderingContext2D) {
    // Dark background
    ctx.fillStyle = '#0a0a0f';
    ctx.fillRect(0, 0, this.width, this.height);

    // Title
    this.drawText('G U N A W', this.width / 2, 200, {
      font: 'bold 64px "Times New Roman", serif',
      color: '#8b0000',
      align: 'center',
    });
    this.drawText('The Eclipse of Ash', this.width / 2, 250, {
      font: '24px "Times New Roman", serif',
      color: '#c0a060',
      align: 'center',
    });

    // Progress bar
    const barWidth = 400;
    const barHeight = 20;
    const barX = (this.width - barWidth) / 2;
    const barY = 400;

    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barWidth, barHeight);

    const fillWidth = (this.progress / Math.max(this.total, 1)) * (barWidth - 4);
    ctx.fillStyle = '#8b0000';
    ctx.fillRect(barX + 2, barY + 2, fillWidth, barHeight - 4);

    this.drawText(
      `Loading assets... ${this.progress}/${this.total}`,
      this.width / 2,
      barY + 50,
      { font: '16px monospace', color: '#666', align: 'center' }
    );
  }
}
