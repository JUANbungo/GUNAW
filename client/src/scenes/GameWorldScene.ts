// Game world scene — the actual gameplay canvas.
// Connects to Colyseus server and renders the hub/zones.
// STUB: room join + basic rendering only. No combat yet.

import { BaseScene } from '../core/BaseScene';
import type { Game } from '../core/Game';
import { ASSET_PATHS } from '../utils/constants';
import type { ClassId, ZoneId } from '@gunaw/shared';

interface PlayerEntity {
  id: string;
  classId: ClassId;
  x: number;
  y: number;
  facing: 'left' | 'right';
  animation: string;
  frame: number;
}

export class GameWorldScene extends BaseScene {
  private game: Game;
  private classId: ClassId = 'penitente';
  private zoneId: ZoneId = 'hub_lantern';
  private player: PlayerEntity | null = null;
  private entities: Map<string, PlayerEntity> = new Map();
  private connected = false;
  private lastFrameTime = 0;
  private actionElapsed = 0;

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number, game: Game) {
    super(ctx, w, h);
    this.game = game;
  }

  enter(params?: Record<string, unknown>) {
    this.classId = (params?.classId as ClassId) ?? 'penitente';
    this.zoneId = 'hub_lantern';
    this.connected = false;
    this.entities.clear();

    // Create local player placeholder
    this.player = {
      id: 'local',
      classId: this.classId,
      x: 640,
      y: 600,
      facing: 'left',
      animation: 'idle',
      frame: 0,
    };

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
      if (this.actionElapsed >= 720) {
        player.animation = 'idle';
        player.frame = 0;
        this.actionElapsed = 0;
      }
    }

    // Animate frames at ~10 FPS
    this.lastFrameTime += deltaTime;
    if (this.lastFrameTime >= 100) {
      this.lastFrameTime = 0;
      player.frame = (player.frame + 1) % 6;
    }
  }

  handleKeyDown(key: string) {
    // TODO: Movement input → send to server
    if (!this.player) return;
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
      this.player.animation = 'walk';
    }
    // Keep the whole sprite on screen; feet cannot go below the ground line.
    this.player.y = Math.max(144, Math.min(600, this.player.y));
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

  handleClick(): void {
    this.startAttack();
  }

  private startAttack(): void {
    if (!this.player || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'attack';
    this.player.frame = 0;
    this.actionElapsed = 0;
  }

  // Plays the get_hurt animation once; future damage handling can call this too.
  private startHurt(): void {
    if (!this.player || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'get_hurt';
    this.player.frame = 0;
    this.actionElapsed = 0;
  }

  render(ctx: CanvasRenderingContext2D) {
    // Sky gradient — dark gothic
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, '#1a0a1a');
    sky.addColorStop(0.6, '#2a1a2a');
    sky.addColorStop(1, '#0a0a0f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Moon / eclipse
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.arc(this.width - 200, 150, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a0a0f';
    ctx.beginPath();
    ctx.arc(this.width - 180, 140, 55, 0, Math.PI * 2);
    ctx.fill();

    // Ground
    ctx.fillStyle = '#1a1a0a';
    ctx.fillRect(0, 600, this.width, this.height - 600);
    ctx.strokeStyle = '#3a3a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.lineTo(this.width, 600);
    ctx.stroke();

    // Zone name
    this.drawText('Sanctuary of the Last Lantern', 20, 40, {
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

    // Controls hint
    this.drawText('WASD / Arrows to move · Space / Click to attack · H: get hurt', 20, this.height - 20, {
      font: '14px monospace',
      color: '#555',
    });
  }

  private renderCharacter(ctx: CanvasRenderingContext2D, entity: PlayerEntity) {
    const stripKey =
      entity.animation === 'walk'
        ? `class_${entity.classId}_walk`
        : entity.animation === 'attack'
          ? `class_${entity.classId}_attack`
          : entity.animation === 'get_hurt'
            ? `class_${entity.classId}_get_hurt`
            : `class_${entity.classId}`;
    const img =
      this.game.assetLoader.get(stripKey) ?? this.game.assetLoader.get(`class_${entity.classId}`);
    // Strips are horizontal 6-frame sheets (e.g. 960x144 => 160x144 frames).
    const frameWidth = img ? img.naturalWidth / 6 : 0;
    const frameHeight = img ? img.naturalHeight : 144;
    const frameX = entity.frame * frameWidth;

    ctx.save();
    if (entity.facing === 'right') {
      // flipX for right-facing
      ctx.translate(entity.x + 80, entity.y - 144);
      ctx.scale(-1, 1);
      if (img) {
        ctx.drawImage(
          img,
          frameX, 0, frameWidth, frameHeight,
          -80, 0, 160, 144
        );
      } else {
        ctx.fillStyle = '#8b0000';
        ctx.fillRect(-40, -100, 80, 100);
      }
    } else {
      if (img) {
        ctx.drawImage(
          img,
          frameX, 0, frameWidth, frameHeight,
          entity.x - 80, entity.y - 144, 160, 144
        );
      } else {
        ctx.fillStyle = '#8b0000';
        ctx.fillRect(entity.x - 40, entity.y - 100, 80, 100);
      }
    }
    ctx.restore();

    // Name label
    this.drawText(entity.id === 'local' ? 'You' : entity.id, entity.x, entity.y + 20, {
      font: '12px monospace',
      color: '#fff',
      align: 'center',
    });
  }
}
