// Game world scene — the actual gameplay canvas.
// Idle game loop with waves: the player auto-attacks nearby monsters,
// clears a wave to advance to the next one, and on death wakes up at the Inn
// to rest and retry the current wave.

import { BaseScene } from '../core/BaseScene';
import type { Game } from '../core/Game';
import type { ClassId, ZoneId } from '@gunaw/shared';
import { getWaveSpawns, monsterAssetKey, type MonsterAnimation } from '../utils/monsters';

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
  hp: number;
  maxHp: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  actionElapsed: number;
  dead: boolean;
}

const FRAME_COUNT = 6;
const FRAME_DURATION_MS = 100;
const ACTION_DURATION_MS = 720;
const DEATH_SEQUENCE_MS = 1200;
const INN_DURATION_MS = 2500;
const WAVE_BREAK_MS = 2000;
const GROUND_Y = 600;
const HORIZON_Y = 380;
const CHARACTER_SCALE = 1.3;

// Easy-going idle balance: the player is sturdy and hits hard; monsters are
// weak and slow, and grow tougher each wave.
const PLAYER_MAX_HP = 150;
const PLAYER_DAMAGE = 15;
const PLAYER_COOLDOWN = 800;
const MONSTER_BASE_HP = 30;
const MONSTER_HP_PER_WAVE = 5;
const MONSTER_DAMAGE = 3;
const MONSTER_COOLDOWN = 1800;
const WAVE_HEAL = 25;

export class GameWorldScene extends BaseScene {
  private game: Game;
  private classId: ClassId = 'penitente';
  private zoneId: ZoneId = 'hub_lantern';
  private player: GameEntity | null = null;
  private entities: Map<string, GameEntity> = new Map();
  private connected = false;
  private lastFrameTime = 0;
  private wave = 1;
  private waveBreak = false;
  private breakTimer = 0;
  private inInn = false;
  private innTimer = 0;

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number, game: Game) {
    super(ctx, w, h);
    this.game = game;
  }

  enter(params?: Record<string, unknown>) {
    this.classId = (params?.classId as ClassId) ?? 'penitente';
    this.zoneId = 'hub_lantern';
    this.connected = false;
    this.lastFrameTime = 0;
    this.wave = 1;
    this.waveBreak = false;
    this.breakTimer = 0;
    this.inInn = false;
    this.innTimer = 0;

    this.player = {
      id: 'local',
      x: 640,
      y: GROUND_Y,
      facing: 'left',
      animation: 'idle',
      frame: 0,
      sprites: {
        idle: `class_${this.classId}`,
        walk: `class_${this.classId}_walk`,
        attack: `class_${this.classId}_attack`,
        get_hurt: `class_${this.classId}_get_hurt`,
      },
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      damage: PLAYER_DAMAGE,
      attackRange: 260,
      attackCooldown: PLAYER_COOLDOWN,
      attackTimer: 0,
      actionElapsed: 0,
      dead: false,
    };

    this.spawnWave(this.wave);

    // TODO: Connect to Colyseus server
    // this.connectToServer();
  }

  private spawnWave(wave: number): void {
    this.entities.clear();
    getWaveSpawns(wave).forEach((spawn, index) => {
      this.entities.set(`monster_${index}`, {
        id: `monster_${index}`,
        x: spawn.x,
        y: spawn.y,
        facing: spawn.dir === 1 ? 'right' : 'left',
        animation: 'walk',
        frame: index % FRAME_COUNT,
        sprites: {
          idle: monsterAssetKey(spawn.type, 'idle'),
          walk: monsterAssetKey(spawn.type, 'walk'),
          attack: monsterAssetKey(spawn.type, 'attack'),
          get_hurt: monsterAssetKey(spawn.type, 'get_hurt'),
          death: monsterAssetKey(spawn.type, 'death'),
        },
        patrol: { minX: spawn.patrol.minX, maxX: spawn.patrol.maxX, dir: spawn.dir, speed: spawn.speed },
        hp: MONSTER_BASE_HP + (wave - 1) * MONSTER_HP_PER_WAVE,
        maxHp: MONSTER_BASE_HP + (wave - 1) * MONSTER_HP_PER_WAVE,
        damage: MONSTER_DAMAGE,
        attackRange: 140,
        attackCooldown: MONSTER_COOLDOWN,
        attackTimer: 0,
        actionElapsed: 0,
        dead: false,
      });
    });
  }

  private enterInn(): void {
    this.inInn = true;
    this.innTimer = 0;
    this.waveBreak = false;
    this.entities.clear();
  }

  private async connectToServer() {
    // STUB: Colyseus connection will be implemented here.
    this.connected = true;
  }

  exit() {
    // TODO: Leave room
  }

  update(deltaTime: number) {
    const player = this.player;
    if (!player) return;

    // At the Inn: rest, then retry the current wave at full HP.
    if (this.inInn) {
      this.innTimer += deltaTime;
      if (this.innTimer >= INN_DURATION_MS) {
        this.inInn = false;
        player.x = 640;
        player.y = GROUND_Y;
        player.hp = player.maxHp;
        player.dead = false;
        player.animation = 'idle';
        player.frame = 0;
        player.attackTimer = 0;
        this.spawnWave(this.wave);
      }
      return;
    }

    // Death sequence: collapse for a moment, then wake up at the Inn.
    if (player.dead) {
      player.actionElapsed += deltaTime;
      if (player.actionElapsed >= DEATH_SEQUENCE_MS) this.enterInn();
      return;
    }

    // Wave flow: clear all monsters to advance, with a short break and heal.
    if (this.waveBreak) {
      this.breakTimer += deltaTime;
      if (this.breakTimer >= WAVE_BREAK_MS) {
        this.wave += 1;
        this.waveBreak = false;
        this.spawnWave(this.wave);
      }
    } else if (this.entities.size === 0) {
      this.waveBreak = true;
      this.breakTimer = 0;
      player.hp = Math.min(player.maxHp, player.hp + WAVE_HEAL);
    }

    this.updateAction(player, deltaTime);

    // Idle game: the player automatically attacks the nearest monster in range.
    player.attackTimer += deltaTime;
    if (
      player.attackTimer >= player.attackCooldown &&
      player.animation !== 'attack' &&
      player.animation !== 'get_hurt'
    ) {
      const target = this.nearestMonster(player);
      if (target) {
        player.facing = target.x < player.x ? 'left' : 'right';
        this.startAttack();
        player.attackTimer = 0;
        this.damageMonster(target, player.damage);
      }
    }

    for (const entity of this.entities.values()) {
      if (entity.dead) {
        entity.actionElapsed += deltaTime;
        continue;
      }
      this.updateAction(entity, deltaTime);

      const dx = player.x - entity.x;
      const dy = player.y - entity.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= entity.attackRange) {
        // In range: stop patrolling and fight back.
        entity.facing = dx < 0 ? 'left' : 'right';
        entity.attackTimer += deltaTime;
        if (entity.attackTimer >= entity.attackCooldown && entity.animation !== 'attack') {
          entity.animation = 'attack';
          entity.frame = 0;
          entity.actionElapsed = 0;
          entity.attackTimer = 0;
          player.hp = Math.max(0, player.hp - entity.damage);
          if (player.hp === 0) {
            player.dead = true;
            player.animation = 'get_hurt';
            player.frame = 0;
            player.actionElapsed = 0;
          } else if (player.animation !== 'attack') {
            player.animation = 'get_hurt';
            player.frame = 0;
            player.actionElapsed = 0;
          }
        }
      } else {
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

    // Remove monsters whose death animation has finished.
    for (const [id, entity] of this.entities) {
      if (entity.dead && entity.actionElapsed >= ACTION_DURATION_MS) this.entities.delete(id);
    }
  }

  private updateAction(entity: GameEntity, deltaTime: number): void {
    if (entity.animation === 'attack' || entity.animation === 'get_hurt') {
      entity.actionElapsed += deltaTime;
      if (entity.actionElapsed >= ACTION_DURATION_MS) {
        entity.animation = 'idle';
        entity.frame = 0;
        entity.actionElapsed = 0;
      }
    }
  }

  private nearestMonster(player: GameEntity): GameEntity | null {
    let nearest: GameEntity | null = null;
    let nearestDist = player.attackRange;
    for (const entity of this.entities.values()) {
      if (entity.dead) continue;
      const dist = Math.hypot(player.x - entity.x, player.y - entity.y);
      if (dist <= nearestDist) {
        nearest = entity;
        nearestDist = dist;
      }
    }
    return nearest;
  }

  private damageMonster(target: GameEntity, damage: number): void {
    target.hp = Math.max(0, target.hp - damage);
    if (target.hp === 0 && !target.dead) {
      target.dead = true;
      target.animation = 'death';
      target.frame = 0;
      target.actionElapsed = 0;
    }
  }

  handleKeyDown(key: string) {
    if (!this.player || this.player.dead || this.inInn) return;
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
    this.player.y = Math.max(190, Math.min(GROUND_Y, this.player.y));
  }

  handleKeyUp(key: string) {
    if (!this.player || this.player.dead || this.inInn) return;
    if (this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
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
    if (this.player && !this.player.dead && !this.inInn) this.startAttack();
  }

  private startAttack(): void {
    if (!this.player || this.player.dead || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'attack';
    this.player.frame = 0;
    this.player.actionElapsed = 0;
  }

  private startHurt(): void {
    if (!this.player || this.player.dead || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'get_hurt';
    this.player.frame = 0;
    this.player.actionElapsed = 0;
  }

  render(ctx: CanvasRenderingContext2D) {
    if (this.inInn) {
      this.renderInn(ctx);
      return;
    }

    // Sky
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    sky.addColorStop(0, '#1a0a1a');
    sky.addColorStop(1, '#2a1a2a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, HORIZON_Y);

    // Distant skyline silhouettes for depth.
    ctx.fillStyle = '#120a14';
    const towers = [
      { x: 80, w: 60, h: 90 },
      { x: 180, w: 40, h: 140 },
      { x: 300, w: 80, h: 70 },
      { x: 900, w: 50, h: 120 },
      { x: 1000, w: 90, h: 80 },
      { x: 1150, w: 60, h: 150 },
    ];
    for (const t of towers) ctx.fillRect(t.x, HORIZON_Y - t.h, t.w, t.h);

    // Moon / eclipse
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.arc(this.width - 200, 150, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a0a0f';
    ctx.beginPath();
    ctx.arc(this.width - 180, 140, 55, 0, Math.PI * 2);
    ctx.fill();

    // Perspective floor (~3D style).
    const floor = ctx.createLinearGradient(0, HORIZON_Y, 0, this.height);
    floor.addColorStop(0, '#241a24');
    floor.addColorStop(1, '#0a0a0f');
    ctx.fillStyle = floor;
    ctx.fillRect(0, HORIZON_Y, this.width, this.height - HORIZON_Y);

    // Grid: vertical lines converging to the vanishing point.
    ctx.strokeStyle = '#3a2a3a';
    ctx.lineWidth = 1;
    const vx = this.width / 2;
    for (let x = -400; x <= this.width + 400; x += 160) {
      ctx.beginPath();
      ctx.moveTo(vx, HORIZON_Y);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    // Horizontal lines with perspective spacing (cluster near the horizon).
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      const y = HORIZON_Y + (this.height - HORIZON_Y) * t * t;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Zone name
    this.drawText('Sanctuary of the Last Lantern', 20, 40, {
      font: 'bold 24px "Times New Roman", serif',
      color: '#c0a060',
    });

    // Wave HUD
    this.drawText(`Wave ${this.wave}`, this.width / 2, 40, {
      font: 'bold 24px "Times New Roman", serif',
      color: '#c0a060',
      align: 'center',
    });
    if (this.waveBreak) {
      this.drawText(`Wave cleared! +${WAVE_HEAL} HP`, this.width / 2, 75, {
        font: '16px monospace',
        color: '#0f0',
        align: 'center',
      });
    }

    // Connection status
    this.drawText(
      this.connected ? '● SERVER CONNECTED' : '○ OFFLINE (stub)',
      this.width - 20,
      40,
      { font: '14px monospace', color: this.connected ? '#0f0' : '#f80', align: 'right' }
    );

    // Render other entities, farther rows (smaller y) first for depth.
    const sorted = [...this.entities.values()].sort((a, b) => a.y - b.y);
    for (const entity of sorted) {
      this.renderCharacter(ctx, entity);
    }

    // Render local player
    if (this.player) {
      this.renderCharacter(ctx, this.player);
    }

    // Controls hint
    this.drawText('Auto-attack ON · WASD / Arrows to move', 20, this.height - 20, {
      font: '14px monospace',
      color: '#555',
    });
  }

  private renderInn(ctx: CanvasRenderingContext2D): void {
    // Warm inn interior.
    ctx.fillStyle = '#2a1a0a';
    ctx.fillRect(0, 0, this.width, this.height);
    const glow = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      50,
      this.width / 2,
      this.height / 2,
      500
    );
    glow.addColorStop(0, '#4a3018');
    glow.addColorStop(1, '#2a1a0a');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.width, this.height);

    // Bed.
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(this.width / 2 - 150, this.height / 2, 300, 120);
    ctx.fillStyle = '#c0a060';
    ctx.fillRect(this.width / 2 - 150, this.height / 2, 300, 30);

    this.drawText('Welcome to the Inn', this.width / 2, this.height / 2 - 60, {
      font: 'bold 32px "Times New Roman", serif',
      color: '#c0a060',
      align: 'center',
    });
    this.drawText('Resting... your wounds are healed.', this.width / 2, this.height / 2 - 20, {
      font: '16px monospace',
      color: '#fff',
      align: 'center',
    });
    this.drawText('Zzz...', this.width / 2, this.height / 2 + 170, {
      font: '20px monospace',
      color: '#c0a060',
      align: 'center',
    });
  }

  private renderCharacter(ctx: CanvasRenderingContext2D, entity: GameEntity) {
    const stripKey = entity.sprites[entity.animation as MonsterAnimation] ?? entity.sprites.idle;
    const img = this.game.assetLoader.get(stripKey) ?? this.game.assetLoader.get(entity.sprites.idle);
    // Strips are horizontal 6-frame sheets (960x144 => 160x144 frames).
    const frameWidth = img ? img.naturalWidth / FRAME_COUNT : 160;
    const frameHeight = img ? img.naturalHeight : 144;
    const frameX = entity.frame * frameWidth;
    // Pseudo-3D depth: farther entities (smaller y) render smaller.
    const depthScale = (0.7 + 0.3 * Math.max(0, Math.min(1, (entity.y - 450) / 150))) * CHARACTER_SCALE;
    const destW = frameWidth * depthScale;
    const destH = frameHeight * depthScale;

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

    // HP bar above the sprite.
    if (!entity.dead) {
      const barW = 60 * depthScale;
      const barX = entity.x - barW / 2;
      const barY = entity.y - destH - 10;
      ctx.fillStyle = '#301010';
      ctx.fillRect(barX, barY, barW, 5);
      ctx.fillStyle = entity.id === 'local' ? '#0f0' : '#f33';
      ctx.fillRect(barX, barY, barW * (entity.hp / entity.maxHp), 5);
    }

    // Name label (hordes stay label-free to avoid clutter).
    const label = entity.label ?? (entity.id === 'local' ? 'You' : undefined);
    if (label) {
      const labelY = entity.labelAbove ? entity.y - destH - 10 : entity.y + 20;
      this.drawText(label, entity.x, labelY, {
        font: '12px monospace',
        color: '#fff',
        align: 'center',
      });
    }
  }
}
