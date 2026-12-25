// Game world scene — the actual gameplay canvas.
// Connects to Colyseus server and renders the hub/zones.
// STUB: room join + basic rendering only. No combat yet.

import { BaseScene } from '../core/BaseScene';
import type { Game } from '../core/Game';
import { CLASSES, type ClassId, type ZoneId } from '@gunaw/shared';
import { MONSTERS, monsterAssetKey, type MonsterAnimation } from '../utils/monsters';
import { playClassSfx, playGlobalSfx } from '../ui/sfx';

interface GameEntity {
  id: string;
  x: number;
  y: number;
  facing: 'left' | 'right';
  animation: string;
  frame: number;
  /** Maps animation name to the loaded asset key of its sprite strip. */
  sprites: Partial<Record<MonsterAnimation, string>> & { idle: string };
  label?: string;
  labelAbove?: boolean;
  patrol?: { minX: number; maxX: number; dir: 1 | -1; speed: number };
}

const FRAME_COUNT = 6;
const FRAME_DURATION_MS = 100;
const ACTION_DURATION_MS = 720;
const GROUND_Y = 600;
const HUD_HEIGHT = 120;

type Overlay = 'none' | 'select' | 'inventory' | 'character';

const OVERLAY_KEYS: Record<string, Exclude<Overlay, 'none'>> = { m: 'select', i: 'inventory', c: 'character' };
const INN_BACKGROUND = 'ui_inn';
const INN_LABEL = 'Sanctuary of the Last Lantern';
const REGIONS = [
  { key: '1', label: 'Whispering Woods', tileset: 'tileset_base' },
  { key: '2', label: 'Poison Marsh / Corrupted Wasteland', tileset: 'tileset_wilds' },
  { key: '3', label: 'Frozen Slopes / Volcanic Abyss / Sand Ruins', tileset: 'tileset_wastes' },
  { key: '4', label: 'Ruined Gothic Citadel / Ancient Crypt', tileset: 'tileset_gothic' },
];

interface SelectButton {
  id: 'inventory' | 'character' | 'depart' | 'inn';
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export class GameWorldScene extends BaseScene {
  private game: Game;
  private classId: ClassId = 'penitente';
  private zoneId: ZoneId = 'hub_lantern';
  private player: GameEntity | null = null;
  private entities: Map<string, GameEntity> = new Map();
  private connected = false;
  private lastFrameTime = 0;
  private actionElapsed = 0;
  private overlay: Overlay = 'none';
  private backgroundKey = INN_BACKGROUND;
  private zoneLabel = INN_LABEL;

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number, game: Game) {
    super(ctx, w, h);
    this.game = game;
  }

  enter(params?: Record<string, unknown>) {
    this.classId = (params?.classId as ClassId) ?? 'penitente';
    this.zoneId = 'hub_lantern';
    this.connected = false;
    this.entities.clear();
    this.actionElapsed = 0;
    this.overlay = 'none';
    this.backgroundKey = INN_BACKGROUND;
    this.zoneLabel = INN_LABEL;

    this.player = {
      id: 'local',
      x: 640,
      y: GROUND_Y,
      facing: 'left',
      animation: 'idle',
      frame: 0,
      labelAbove: true,
      sprites: {
        idle: `class_${this.classId}`,
        walk: `class_${this.classId}_walk`,
        attack: `class_${this.classId}_attack`,
        get_hurt: `class_${this.classId}_get_hurt`,
      },
    };

    for (const def of MONSTERS) {
      this.entities.set(def.id, {
        id: def.id,
        x: def.x,
        y: GROUND_Y,
        facing: 'left',
        animation: 'walk',
        frame: 0,
        sprites: {
          idle: monsterAssetKey(def.id, 'idle'),
          walk: monsterAssetKey(def.id, 'walk'),
          attack: monsterAssetKey(def.id, 'attack'),
          get_hurt: monsterAssetKey(def.id, 'get_hurt'),
          death: monsterAssetKey(def.id, 'death'),
        },
        label: def.name,
        labelAbove: true,
        patrol: { minX: def.patrol.minX, maxX: def.patrol.maxX, dir: 1, speed: 25 },
      });
    }

    // TODO: Connect to Colyseus server
    // this.connectToServer();
  }

  private async connectToServer() {
    // STUB: Colyseus connection will be implemented here.
    // import { Client } from 'colyseus.js';
    // const client = new Client('ws://localhost:2567');
    // const room = await client.joinOrCreate('sanctuary');
    // room.onMessage(...)
    this.connected = true;
  }

  exit() {
    // TODO: Leave room
  }

  update(deltaTime: number) {
    const player = this.player;
    if (!player) return;

    if (player.animation === 'attack' || player.animation === 'get_hurt') {
      this.actionElapsed += deltaTime;
      if (this.actionElapsed >= ACTION_DURATION_MS) {
        player.animation = 'idle';
        player.frame = 0;
        this.actionElapsed = 0;
      }
    }

    // Monster patrol: walk back and forth within their range.
    for (const entity of this.entities.values()) {
      const patrol = entity.patrol;
      if (!patrol) continue;
      entity.x += (patrol.dir * patrol.speed * deltaTime) / 1000;
      entity.facing = patrol.dir === 1 ? 'right' : 'left';
      entity.animation = 'walk';
      if (entity.x <= patrol.minX) {
        entity.x = patrol.minX;
        patrol.dir = 1;
      } else if (entity.x >= patrol.maxX) {
        entity.x = patrol.maxX;
        patrol.dir = -1;
      }
    }

    // Animate frames at ~10 FPS for every entity.
    this.lastFrameTime += deltaTime;
    if (this.lastFrameTime >= FRAME_DURATION_MS) {
      this.lastFrameTime = 0;
      player.frame = (player.frame + 1) % FRAME_COUNT;
      for (const entity of this.entities.values()) {
        entity.frame = (entity.frame + 1) % FRAME_COUNT;
      }
    }
  }

  handleKeyDown(key: string) {
    // TODO: Movement input → send to server
    if (!this.player) return;
    const lower = key.toLowerCase();
    if (lower === 'escape') {
      this.overlay = 'none';
      return;
    }
    const overlayKey = OVERLAY_KEYS[lower];
    if (overlayKey) {
      this.overlay = this.overlay === overlayKey ? 'none' : overlayKey;
      return;
    }
    if (this.overlay === 'select') {
      if (lower === 'b' || key === '0') {
        this.travelTo(INN_BACKGROUND, INN_LABEL);
        return;
      }
      const region = REGIONS.find((r) => r.key === key);
      if (region) this.travelTo(region.tileset, region.label);
      return;
    }
    if (this.overlay !== 'none') return;
    if (key === ' ') {
      this.startAttack();
      return;
    }
    if (key === 'h' || key === 'H') {
      this.startHurt();
      return;
    }
    const speed = 4;
    switch (key) {
      case 'ArrowLeft':
      case 'a':
        this.player.x -= speed;
        this.player.facing = 'left';
        break;
      case 'ArrowRight':
      case 'd':
        this.player.x += speed;
        this.player.facing = 'right';
        break;
      case 'ArrowUp':
      case 'w':
        this.player.y -= speed;
        break;
      case 'ArrowDown':
      case 's':
        this.player.y += speed;
        break;
      default:
        return;
    }
    if (this.player.animation !== 'attack' && this.player.animation !== 'get_hurt') {
      if (this.player.animation === 'idle') playGlobalSfx('walk');
      this.player.animation = 'walk';
    }
    // Keep the whole sprite on screen; feet cannot go below the ground line.
    this.player.y = Math.max(144, Math.min(GROUND_Y, this.player.y));
  }

  handleKeyUp(key: string) {
    if (!this.player || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    switch (key) {
      case 'ArrowLeft':
      case 'a':
      case 'ArrowRight':
      case 'd':
      case 'ArrowUp':
      case 'w':
      case 'ArrowDown':
      case 's':
        this.player.animation = 'idle';
        this.player.frame = 0;
        break;
    }
  }

  handleClick(x: number, y: number): void {
    if (this.overlay === 'select') {
      const btn = this.getSelectButtons().find(
        (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
      );
      if (!btn) return;
      if (btn.id === 'inventory' || btn.id === 'character') this.overlay = btn.id;
      else if (btn.id === 'inn') this.travelTo(INN_BACKGROUND, INN_LABEL);
      else this.overlay = 'none';
      return;
    }
    if (this.overlay !== 'none') return;
    this.startAttack();
  }

  private travelTo(backgroundKey: string, label: string): void {
    this.backgroundKey = backgroundKey;
    this.zoneLabel = label;
    this.overlay = 'none';
  }

  private startAttack(): void {
    if (!this.player || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'attack';
    this.player.frame = 0;
    this.actionElapsed = 0;
    playClassSfx(this.classId, 'attack');
  }

  // Plays the get_hurt animation once; future damage handling can call this too.
  private startHurt(): void {
    if (!this.player || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'get_hurt';
    this.player.frame = 0;
    this.actionElapsed = 0;
    playClassSfx(this.classId, 'hurt');
  }

  render(ctx: CanvasRenderingContext2D) {
    if (this.overlay !== 'none') {
      this.renderOverlay(ctx);
      return;
    }
    const background = this.game.assetLoader.get(this.backgroundKey);
    if (background) {
      ctx.drawImage(background, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Zone name
    this.drawText(this.zoneLabel, 20, 40, {
      font: 'bold 24px "Times New Roman", serif',
      color: '#c0a060',
    });

    // Connection status
    this.drawText(
      this.connected ? '● SERVER CONNECTED' : '○ OFFLINE (stub)',
      this.width - 20,
      40,
      { font: '14px monospace', color: this.connected ? '#0f0' : '#f80', align: 'right' }
    );

    // Render other entities
    for (const entity of this.entities.values()) {
      this.renderCharacter(ctx, entity);
    }

    // Render local player
    if (this.player) {
      this.renderCharacter(ctx, this.player);
    }

    this.renderHud(ctx);

    // Controls hint
    this.drawText('WASD move · Space attack · H hurt · M map · I inventory · C character', 20, this.height - HUD_HEIGHT - 8, {
      font: '14px monospace',
      color: '#555',
    });
  }

  private renderOverlay(ctx: CanvasRenderingContext2D): void {
    const key =
      this.overlay === 'select' ? 'ui_select_level' : this.overlay === 'inventory' ? 'ui_inventory' : 'ui_character';
    const img = this.game.assetLoader.get(key);
    if (img) {
      ctx.drawImage(img, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, this.width, this.height);
    }
    if (this.overlay === 'select') {
      this.renderSelectBar(ctx);
      return;
    }
    const hint = this.overlay === 'inventory' ? 'I/Esc: close' : 'C/Esc: close';
    this.drawText(hint, 20, this.height - 20, { font: '14px monospace', color: '#fff' });
  }

  private renderHud(ctx: CanvasRenderingContext2D): void {
    const y = this.height - HUD_HEIGHT;
    this.drawPanel(10, y, this.width - 20, HUD_HEIGHT - 10);
    const portrait = this.game.assetLoader.get(`portrait_${this.classId}`);
    const size = 84;
    if (portrait) ctx.drawImage(portrait, 24, y + 8, size, size);
    const infoX = 24 + size + 16;
    this.drawText(CLASSES[this.classId].name.toUpperCase(), infoX, y + 32, {
      font: 'bold 22px "Times New Roman", serif',
      color: '#c0a060',
    });
    this.drawBar(ctx, infoX, y + 46, 260, 16, 'HP', '#4ade80');
    this.drawBar(ctx, infoX, y + 74, 260, 16, 'MP', '#60a5fa');
  }

  private drawBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, color: string): void {
    ctx.fillStyle = '#1a1a0a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    this.drawText(label, x + 8, y + h - 4, { font: 'bold 12px monospace', color: '#fff' });
  }

  private getSelectButtons(): SelectButton[] {
    const w = 150;
    const h = 40;
    const gap = 12;
    const defs = [
      { id: 'inventory', label: 'INVENTORY (I)' },
      { id: 'character', label: 'CHARACTER (C)' },
      { id: 'depart', label: 'DEPART' },
      { id: 'inn', label: 'BACK TO INN (B)' },
    ] as const;
    const totalW = defs.length * w + (defs.length - 1) * gap;
    const startX = this.width - 24 - totalW;
    return defs.map((d, i) => ({ ...d, x: startX + i * (w + gap), y: this.height - 62, w, h }));
  }

  private renderSelectBar(ctx: CanvasRenderingContext2D): void {
    const y = this.height - HUD_HEIGHT;
    this.drawPanel(10, y, this.width - 20, HUD_HEIGHT - 10);
    const portrait = this.game.assetLoader.get(`portrait_${this.classId}`);
    const size = 84;
    if (portrait) ctx.drawImage(portrait, 24, y + 8, size, size);
    const infoX = 24 + size + 16;
    this.drawText(CLASSES[this.classId].name.toUpperCase(), infoX, y + 40, {
      font: 'bold 22px "Times New Roman", serif',
      color: '#c0a060',
    });
    this.drawText('SELECT LEVEL', infoX, y + 68, { font: '14px monospace', color: '#b8a888' });
    for (const btn of this.getSelectButtons()) {
      this.drawPanel(btn.x, btn.y, btn.w, btn.h);
      this.drawText(btn.label, btn.x + 12, btn.y + 26, { font: 'bold 14px monospace', color: '#c0a060' });
    }
  }

  private renderCharacter(ctx: CanvasRenderingContext2D, entity: GameEntity) {
    const stripKey = entity.sprites[entity.animation as MonsterAnimation] ?? entity.sprites.idle;
    const img = this.game.assetLoader.get(stripKey) ?? this.game.assetLoader.get(entity.sprites.idle);
    // Strips are horizontal 6-frame sheets (960x144 => 160x144 frames).
    const frameWidth = img ? img.naturalWidth / FRAME_COUNT : 160;
    const frameHeight = img ? img.naturalHeight : 144;
    const frameX = entity.frame * frameWidth;
    const destW = frameWidth;
    const destH = frameHeight;

    ctx.save();
    if (entity.facing === 'right') {
      // flipX for right-facing, mirrored around the entity's center
      ctx.translate(entity.x, entity.y - destH);
      ctx.scale(-1, 1);
      if (img) {
        ctx.drawImage(img, frameX, 0, frameWidth, frameHeight, -destW / 2, 0, destW, destH);
      } else {
        ctx.fillStyle = '#8b0000';
        ctx.fillRect(-40, -100, 80, 100);
      }
    } else {
      if (img) {
        ctx.drawImage(img, frameX, 0, frameWidth, frameHeight, entity.x - destW / 2, entity.y - destH, destW, destH);
      } else {
        ctx.fillStyle = '#8b0000';
        ctx.fillRect(entity.x - 40, entity.y - 100, 80, 100);
      }
    }
    ctx.restore();

    // Name label
    const label = entity.label ?? (entity.id === 'local' ? 'You' : entity.id);
    const labelY = entity.labelAbove ? entity.y - destH - 10 : entity.y + 20;
    this.drawText(label, entity.x, labelY, {
      font: '12px monospace',
      color: '#fff',
      align: 'center',
    });
  }
}
