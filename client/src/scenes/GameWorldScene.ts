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
  private animationFrame = 0;
  private lastFrameTime = 0;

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
      y: 136,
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
    // Animate frames at ~10 FPS
    if (deltaTime - this.lastFrameTime > 100) {
      this.animationFrame = (this.animationFrame + 1) % 6;
      this.lastFrameTime = deltaTime;
      if (this.player) this.player.frame = this.animationFrame;
    }
  }

  handleKeyDown(key: string) {
    // TODO: Movement input → send to server
    if (!this.player) return;
    const speed = 4;
    switch (key) {
      case 'ArrowLeft':
      case 'a':
        this.player.x -= speed;
        this.player.facing = 'left';
        this.player.animation = 'walk';
        break;
      case 'ArrowRight':
      case 'd':
        this.player.x += speed;
        this.player.facing = 'right';
        this.player.animation = 'walk';
        break;
      case 'ArrowUp':
      case 'w':
        this.player.y -= speed;
        break;
      case 'ArrowDown':
      case 's':
        this.player.y += speed;
        break;
    }
    // Clamp to ground
    this.player.y = Math.max(136, Math.min(600, this.player.y));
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
    this.drawText('WASD / Arrow keys to move', 20, this.height - 20, {
      font: '14px monospace',
      color: '#555',
    });
  }

  private renderCharacter(ctx: CanvasRenderingContext2D, entity: PlayerEntity) {
    const img = this.game.assetLoader.get(`class_${entity.classId}`);
    const frameWidth = 160 / 6; // 6 frames per animation
    const frameX = entity.frame * frameWidth;

    ctx.save();
    if (entity.facing === 'right') {
      // flipX for right-facing
      ctx.translate(entity.x + 80, entity.y - 144);
      ctx.scale(-1, 1);
      if (img) {
        ctx.drawImage(
          img,
          frameX, 0, frameWidth, 144,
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
          frameX, 0, frameWidth, 144,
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
