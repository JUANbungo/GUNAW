// Main game loop and scene manager (gameplay canvas only).
// Menu screens are DOM/CSS, handled by src/main.ts + src/ui/.

import type { ClassId } from '@gunaw/shared';
import { GameWorldScene } from '../scenes/GameWorldScene';
import { ASSET_PATHS, CANVAS_HEIGHT, CANVAS_WIDTH } from '../utils/constants';
import { MONSTERS, monsterAssetKey, monsterAssetPath, type MonsterAnimation } from '../utils/monsters';
import { AssetLoader } from './AssetLoader';
import { BaseScene } from './BaseScene';
import { HERO_PORTRAITS } from '../ui/config';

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
    this.setupTouchControls();

    const strips = ASSET_PATHS.sprites.classes[classId];
    const assets: { key: string; path: string }[] = [
      { key: `class_${classId}`, path: strips.idle },
      { key: `class_${classId}_walk`, path: strips.walk },
      { key: `class_${classId}_attack`, path: strips.attack },
      { key: `class_${classId}_get_hurt`, path: strips.getHurt },
      { key: `portrait_${classId}`, path: HERO_PORTRAITS[classId] },
    ];
    const monsterAnims: MonsterAnimation[] = ['idle', 'walk', 'attack', 'get_hurt', 'death'];
    for (const monster of MONSTERS) {
      for (const anim of monsterAnims) {
        assets.push({ key: monsterAssetKey(monster.id, anim), path: monsterAssetPath(monster.id, anim) });
      }
    }
    assets.push(
      { key: 'ui_inn', path: ASSET_PATHS.screens.inn },
      { key: 'ui_inventory', path: ASSET_PATHS.screens.inventory },
      { key: 'ui_character', path: ASSET_PATHS.screens.character },
      { key: 'ui_select_level', path: ASSET_PATHS.screens.selectLevel },
      { key: 'tileset_base', path: ASSET_PATHS.tilesets.base },
      { key: 'tileset_wilds', path: ASSET_PATHS.tilesets.wilds },
      { key: 'tileset_wastes', path: ASSET_PATHS.tilesets.wastes },
      { key: 'tileset_gothic', path: ASSET_PATHS.tilesets.gothic },
    );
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
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
      this.currentScene?.handleKeyDown?.(e.key);
    });
    window.addEventListener('keyup', (e) => {
      this.currentScene?.handleKeyUp?.(e.key);
    });
    window.addEventListener('blur', () => {
      (this.currentScene as GameWorldScene | null)?.releaseKeys();
    });
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      this.currentScene?.handleClick?.(x, y);
    });
  }

  private setupTouchControls() {
    const isTouch = matchMedia('(pointer: coarse)').matches;
    const touchControls = document.getElementById('touch-controls');
    const rotateMessage = document.getElementById('rotate-message');
    if (!isTouch || !touchControls || !rotateMessage) return;

    const updateVisibility = () => {
      const isPortrait = window.innerHeight > window.innerWidth;
      touchControls.classList.toggle('hidden', isPortrait);
      rotateMessage.classList.toggle('hidden', !isPortrait);
    };
    updateVisibility();
    window.addEventListener('resize', updateVisibility);
    window.addEventListener('orientationchange', updateVisibility);

    touchControls.querySelectorAll('.touch-btn').forEach((btn) => {
      const key = (btn as HTMLElement).dataset.key!;
      const isMoveKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key);
      const press = (e: Event) => {
        e.preventDefault();
        this.currentScene?.handleKeyDown?.(key);
        btn.classList.add('active');
      };
      const release = (e: Event) => {
        e.preventDefault();
        if (isMoveKey) this.currentScene?.handleKeyUp?.(key);
        btn.classList.remove('active');
      };
      btn.addEventListener('touchstart', press, { passive: false });
      btn.addEventListener('touchend', release, { passive: false });
      btn.addEventListener('touchcancel', release, { passive: false });
      btn.addEventListener('mousedown', press);
      btn.addEventListener('mouseup', release);
      btn.addEventListener('mouseleave', release);
    });
  }

  private loop = (time: number) => {
    // Clamped so the first frame or a background tab can't cause a huge jump.
    const deltaTime = Math.min(100, Math.max(0, time - this.lastTime));
    this.lastTime = time;

    this.currentScene?.update?.(deltaTime);

    this.ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.ctx.fillStyle = '#0a0a0f';
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    this.currentScene?.render(this.ctx);

    requestAnimationFrame(this.loop);
  };
}
