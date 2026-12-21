// Main game loop and scene manager (gameplay canvas only).
// Menu screens are DOM/CSS, handled by src/main.ts + src/ui/.

import type { ClassId } from '@gunaw/shared';
import { GameWorldScene } from '../scenes/GameWorldScene';
import { ASSET_PATHS, CANVAS_HEIGHT, CANVAS_WIDTH } from '../utils/constants';
import { AssetLoader } from './AssetLoader';
import { BaseScene } from './BaseScene';

type SceneName = 'gameworld';

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scenes: Map<SceneName, BaseScene> = new Map();
  private currentScene: BaseScene | null = null;
  assetLoader: AssetLoader;
  private lastTime = 0;

  constructor(canvasId: string, classId: ClassId) {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false; // Pixel-perfect rendering
    this.assetLoader = new AssetLoader();

    this.scenes.set('gameworld', new GameWorldScene(this.ctx, CANVAS_WIDTH, CANVAS_HEIGHT, this));
    this.setupInput();

    void this.assetLoader
      .load([{ key: `class_${classId}`, path: ASSET_PATHS.sprites.classes[classId] }])
      .then(() => this.switchTo('gameworld', { classId }));

    this.loop(0);
  }

  switchTo(scene: SceneName, params?: Record<string, unknown>) {
    this.currentScene?.exit?.();
    this.currentScene = this.scenes.get(scene)!;
    this.currentScene.enter?.(params);
  }

  private setupInput() {
    window.addEventListener('keydown', (e) => {
      this.currentScene?.handleKeyDown?.(e.key);
    });
  }

  private loop = (time: number) => {
    const deltaTime = time - this.lastTime;
    this.lastTime = time;

    this.currentScene?.update?.(deltaTime);

    this.ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.ctx.fillStyle = '#0a0a0f';
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.currentScene?.render(this.ctx);

    requestAnimationFrame(this.loop);
  };
}
