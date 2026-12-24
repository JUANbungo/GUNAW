// Main game loop and scene manager (gameplay canvas only).
// Menu screens are DOM/CSS, handled by src/main.ts + src/ui/.

import type { ClassId } from '@gunaw/shared';
import { GameWorldScene } from '../scenes/GameWorldScene';
import { ASSET_PATHS, CANVAS_HEIGHT, CANVAS_WIDTH } from '../utils/constants';
import { CLASS_PORTRAIT_PATHS } from '../ui/config';
import { MONSTER_TYPES, monsterAssetKey, monsterAssetPath, type MonsterAnimation } from '../utils/monsters';
import { AssetLoader } from './AssetLoader';
import { BaseScene } from './BaseScene';
import type { SfxPlayer } from '../ui/audio';

type SceneName = 'gameworld';

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private scenes: Map<SceneName, BaseScene> = new Map();
  private currentScene: BaseScene | null = null;
  assetLoader: AssetLoader;
  /** Called when the player chooses to return to the main menu. */
  onExitToMenu: (() => void) | null = null;
  /** Sound effects player, assigned by the app entry point. */
  sfx: SfxPlayer | null = null;
  private stopped = false;
  private lastTime = 0;

  constructor(canvasId: string, classId: ClassId) {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false; // Pixel-perfect rendering
    this.assetLoader = new AssetLoader();

    this.scenes.set('gameworld', new GameWorldScene(this.ctx, CANVAS_WIDTH, CANVAS_HEIGHT, this));
    this.setupInput();

    // Load every class so the player can switch in-game.
    const assets: { key: string; path: string }[] = [];
    const classIds: ClassId[] = ['penitente', 'ruesi', 'dhanur', 'bayang'];
    for (const cid of classIds) {
      const strips = ASSET_PATHS.sprites.classes[cid];
      assets.push({ key: `class_${cid}`, path: strips.idle });
      assets.push({ key: `class_${cid}_walk`, path: strips.walk });
      assets.push({ key: `class_${cid}_attack`, path: strips.attack });
      assets.push({ key: `class_${cid}_get_hurt`, path: strips.getHurt });
      assets.push({ key: `portrait_${cid}`, path: CLASS_PORTRAIT_PATHS[cid] });
    }
    const monsterAnims: MonsterAnimation[] = ['idle', 'walk', 'attack', 'get_hurt', 'death'];
    for (const type of MONSTER_TYPES) {
      for (const anim of monsterAnims) {
        assets.push({ key: monsterAssetKey(type.id, anim), path: monsterAssetPath(type.id, anim) });
      }
    }
    assets.push({ key: 'map_bg', path: '/assets/map/dungeon_bg.png' });
    assets.push({ key: 'proj_arrow', path: '/assets/sprites/projectiles/arrow.png' });
    assets.push({ key: 'proj_fireball', path: '/assets/sprites/projectiles/fireball.png' });
    void this.assetLoader.load(assets).then(() => this.switchTo('gameworld', { classId }));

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
    window.addEventListener('keyup', (e) => {
      this.currentScene?.handleKeyUp?.(e.key);
    });
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      this.currentScene?.handleClick?.(x, y);
    });
  }

  stop(): void {
    this.stopped = true;
  }

  private loop = (time: number) => {
    if (this.stopped) return;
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
