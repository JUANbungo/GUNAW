// Main game loop and scene manager.

import { BaseScene } from './BaseScene';
import { AssetLoader } from './AssetLoader';
import { LoadingScene } from '../scenes/LoadingScene';
import { MainMenuScene } from '../scenes/MainMenuScene';
import { ClassSelectScene } from '../scenes/ClassSelectScene';
import { GameWorldScene } from '../scenes/GameWorldScene';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';

type SceneName = 'loading' | 'mainmenu' | 'classselect' | 'gameworld';

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scenes: Map<SceneName, BaseScene> = new Map();
  private currentScene: BaseScene | null = null;
  private currentSceneName: SceneName = 'loading';
  assetLoader: AssetLoader;
  private lastTime = 0;
  private mouseX = 0;
  private mouseY = 0;

  constructor(canvasId: string) {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false; // Pixel-perfect rendering
    this.assetLoader = new AssetLoader();

    this.registerScenes();
    this.setupInput();
    this.switchTo('loading');
    this.loop(0);
  }

  private registerScenes() {
    this.scenes.set('loading', new LoadingScene(this.ctx, CANVAS_WIDTH, CANVAS_HEIGHT, this));
    this.scenes.set('mainmenu', new MainMenuScene(this.ctx, CANVAS_WIDTH, CANVAS_HEIGHT, this));
    this.scenes.set('classselect', new ClassSelectScene(this.ctx, CANVAS_WIDTH, CANVAS_HEIGHT, this));
    this.scenes.set('gameworld', new GameWorldScene(this.ctx, CANVAS_WIDTH, CANVAS_HEIGHT, this));
  }

  switchTo(scene: SceneName, params?: Record<string, unknown>) {
    this.currentScene?.exit?.();
    this.currentSceneName = scene;
    this.currentScene = this.scenes.get(scene)!;
    this.currentScene.enter?.(params);
  }

  get currentSceneNameValue(): SceneName {
    return this.currentSceneName;
  }

  private setupInput() {
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      this.currentScene?.handleClick?.(x, y);
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      this.mouseY = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      this.currentScene?.handleMouseMove?.(this.mouseX, this.mouseY);
    });

    window.addEventListener('keydown', (e) => {
      this.currentScene?.handleKeyDown?.(e.key);
    });
  }

  private loop = (time: number) => {
    const deltaTime = time - this.lastTime;
    this.lastTime = time;

    // Update
    this.currentScene?.update?.(deltaTime);

    // Render
    this.ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.ctx.fillStyle = '#0a0a0f';
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.currentScene?.render(this.ctx);

    requestAnimationFrame(this.loop);
  };
}
