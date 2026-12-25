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
  hp: number;
  maxHp: number;
  isDead?: boolean;
  deathElapsed?: number;
  attackCooldown?: number;
}

const FRAME_COUNT = 6;
const FRAME_DURATION_MS = 100;
const ACTION_DURATION_MS = FRAME_COUNT * FRAME_DURATION_MS;
const GROUND_Y = 600;
const MIN_WALK_Y = 540; // top of the walkable floor band
const PLAYER_SPEED = 220; // px per second
const MOVE_KEYS: Record<string, [number, number]> = {
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0],
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
};
const HUD_HEIGHT = 120;

// Combat constants
const PLAYER_MAX_HP = 100;
const PLAYER_ATTACK_DAMAGE = 15;
const PLAYER_ATTACK_RANGE = 120;
const MONSTER_MAX_HP = 50;
const MONSTER_ATTACK_DAMAGE = 10;
const MONSTER_ATTACK_RANGE = 100;
const MONSTER_ATTACK_COOLDOWN = 2000; // 2 seconds
const MONSTER_RESPAWN_DELAY = 5000; // 5 seconds
const DEATH_DURATION_MS = 600;

type Overlay = 'none' | 'select' | 'inventory' | 'character';

const OVERLAY_KEYS: Record<string, Exclude<Overlay, 'none'>> = { m: 'select', i: 'inventory', c: 'character' };
const INN_BACKGROUND = 'ui_inn';
const INN_LABEL = 'Sanctuary of the Last Lantern';
// Numbers and click areas (1280x720 canvas) match the artwork on the Select Level map.
// srcY/srcH cut the zone's horizontal band from its tile sheet (1344x756, 3 bands of 252px).
const REGIONS = [
  { key: '1', label: INN_LABEL, tileset: INN_BACKGROUND, x: 150, y: 95, w: 90, h: 100, srcY: 0, srcH: 756 },
  { key: '2', label: 'Whispering Woods', tileset: 'tileset_base', x: 150, y: 145 + 50, w: 90, h: 72, srcY: 0, srcH: 756 },
  { key: '3', label: 'Poison Marsh / Swamp', tileset: 'tileset_wilds', x: 160, y: 270, w: 90, h: 78, srcY: 0, srcH: 252 },
  { key: '4', label: 'Corrupted Wasteland', tileset: 'tileset_wilds', x: 240, y: 200, w: 80, h: 72, srcY: 252, srcH: 252 },
  { key: '5', label: 'Cavern Depths', tileset: 'tileset_wilds', x: 275, y: 272, w: 90, h: 75, srcY: 504, srcH: 252 },
  { key: '6', label: 'Frozen Slopes', tileset: 'tileset_wastes', x: 315, y: 85, w: 90, h: 65, srcY: 0, srcH: 252 },
  { key: '7', label: 'Volcanic Abyss', tileset: 'tileset_wastes', x: 400, y: 85, w: 90, h: 70, srcY: 252, srcH: 252 },
  { key: '8', label: 'Sand Ruins / Oasis', tileset: 'tileset_wastes', x: 325, y: 180, w: 85, h: 80, srcY: 504, srcH: 252 },
  { key: '9', label: 'Ruined Gothic Citadel', tileset: 'tileset_gothic', x: 415, y: 165, w: 85, h: 75, srcY: 0, srcH: 252 },
  { key: '0', label: 'Ancient Crypt / Underworld', tileset: 'tileset_gothic', x: 400, y: 260, w: 100, h: 90, srcY: 252, srcH: 252 },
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
  private heldKeys = new Set<string>();
  private overlay: Overlay = 'none';
  private backgroundKey = INN_BACKGROUND;
  private zoneLabel = INN_LABEL;
  private currentRegion: (typeof REGIONS)[number] | null = REGIONS[0];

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
    this.heldKeys.clear();
    this.overlay = 'none';
    this.backgroundKey = INN_BACKGROUND;
    this.zoneLabel = INN_LABEL;
    this.currentRegion = REGIONS[0];

    this.player = {
      id: 'local',
      x: 640,
      y: GROUND_Y,
      facing: 'left',
      animation: 'idle',
      frame: 0,
      labelAbove: true,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      sprites: {
        idle: `class_${this.classId}`,
        walk: `class_${this.classId}_walk`,
        attack: `class_${this.classId}_attack`,
        get_hurt: `class_${this.classId}_get_hurt`,
      },
    };

    this.updateMonsters();

    // TODO: Connect to Colyseus server
    // this.connectToServer();
  }

  private updateMonsters(): void {
    const isHub = this.backgroundKey === INN_BACKGROUND;
    if (isHub) {
      this.entities.clear();
      return;
    }
    if (this.entities.size > 0) return;
    for (const def of MONSTERS) {
      this.entities.set(def.id, {
        id: def.id,
        x: def.x,
        y: GROUND_Y,
        facing: 'left',
        animation: 'walk',
        frame: 0,
        hp: MONSTER_MAX_HP,
        maxHp: MONSTER_MAX_HP,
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
        attackCooldown: 0,
      });
    }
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

    // Handle player death/respawn
    if (player.hp <= 0) {
      this.respawnPlayer();
      return;
    }

    if (player.animation === 'attack' || player.animation === 'get_hurt') {
      this.actionElapsed += deltaTime;
      if (this.actionElapsed >= ACTION_DURATION_MS) {
        player.animation = 'idle';
        player.frame = 0;
        this.actionElapsed = 0;
      } else {
        // One-shot actions step through their own frames, starting at 0.
        player.frame = Math.floor(this.actionElapsed / FRAME_DURATION_MS);
      }
    }

    this.updateMovement(player, deltaTime);

    // Update monsters: patrol, attack, death, respawn
    for (const entity of this.entities.values()) {
      // Handle death and respawn
      if (entity.isDead) {
        entity.deathElapsed = (entity.deathElapsed ?? 0) + deltaTime;
        if (entity.deathElapsed >= DEATH_DURATION_MS + MONSTER_RESPAWN_DELAY) {
          this.respawnMonster(entity);
        }
        continue;
      }

      // Handle hurt animation
      if (entity.animation === 'get_hurt') {
        entity.deathElapsed = (entity.deathElapsed ?? 0) + deltaTime;
        if (entity.deathElapsed >= ACTION_DURATION_MS) {
          entity.animation = 'idle';
          entity.frame = 0;
          entity.deathElapsed = 0;
        }
        continue;
      }

      // Update attack cooldown
      if (entity.attackCooldown) {
        entity.attackCooldown = Math.max(0, entity.attackCooldown - deltaTime);
      }

      // Monster AI: attack player if in range
      const dist = Math.abs(entity.x - player.x);
      const inFront = (entity.facing === 'right' && player.x > entity.x) || (entity.facing === 'left' && player.x < entity.x);
      if (dist <= MONSTER_ATTACK_RANGE && inFront && !entity.attackCooldown) {
        entity.animation = 'attack';
        entity.frame = 0;
        entity.attackCooldown = MONSTER_ATTACK_COOLDOWN;
        this.damagePlayer(MONSTER_ATTACK_DAMAGE);
        continue;
      }
      if (entity.animation === 'attack') {
        entity.deathElapsed = (entity.deathElapsed ?? 0) + deltaTime;
        if (entity.deathElapsed >= ACTION_DURATION_MS) {
          entity.animation = 'idle';
          entity.frame = 0;
          entity.deathElapsed = 0;
        }
        continue;
      }

      // Monster patrol: walk back and forth within their range.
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
      if (player.animation !== 'attack' && player.animation !== 'get_hurt') {
        player.frame = (player.frame + 1) % FRAME_COUNT;
      }
      for (const entity of this.entities.values()) {
        if (entity.isDead) {
          // Death animation plays through once
          if (entity.frame < FRAME_COUNT - 1) {
            entity.frame++;
          }
        } else if (entity.animation !== 'attack' && entity.animation !== 'get_hurt') {
          entity.frame = (entity.frame + 1) % FRAME_COUNT;
        }
      }
    }
  }

  handleKeyDown(key: string) {
    // TODO: send movement to server
    if (!this.player) return;
    const lower = key.toLowerCase();
    // Track held movement keys even under an overlay; update() applies them.
    if (lower in MOVE_KEYS) {
      this.heldKeys.add(lower);
      return;
    }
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
      if (lower === 'b') {
        this.travelTo(INN_BACKGROUND, INN_LABEL, REGIONS[0]);
        return;
      }
      const region = REGIONS.find((r) => r.key === key);
      if (region) this.travelTo(region.tileset, region.label, region);
      return;
    }
    if (this.overlay !== 'none') return;
    if (key === ' ') this.startAttack();
    else if (lower === 'h') this.startHurt();
  }

  handleKeyUp(key: string) {
    this.heldKeys.delete(key.toLowerCase());
  }

  /** Called when the window loses focus, so no key stays stuck down. */
  releaseKeys(): void {
    this.heldKeys.clear();
  }

  private updateMovement(player: GameEntity, deltaTime: number): void {
    let dx = 0;
    let dy = 0;
    if (this.overlay === 'none') {
      for (const key of this.heldKeys) {
        dx += MOVE_KEYS[key][0];
        dy += MOVE_KEYS[key][1];
      }
    }
    dx = Math.sign(dx);
    dy = Math.sign(dy);
    const busy = player.animation === 'attack' || player.animation === 'get_hurt';

    if (dx === 0 && dy === 0) {
      if (player.animation === 'walk') {
        player.animation = 'idle';
        player.frame = 0;
      }
      return;
    }

    const step = (PLAYER_SPEED * deltaTime) / 1000 / Math.hypot(dx, dy);
    // Keep the whole sprite on screen and the feet on the floor.
    player.x = Math.max(80, Math.min(this.width - 80, player.x + dx * step));
    player.y = Math.max(MIN_WALK_Y, Math.min(GROUND_Y, player.y + dy * step));
    if (dx !== 0) player.facing = dx < 0 ? 'left' : 'right';

    if (!busy && player.animation !== 'walk') {
      player.animation = 'walk';
      playGlobalSfx('walk');
    }
  }

  handleClick(x: number, y: number): void {
    const inside = (b: { x: number; y: number; w: number; h: number }) =>
      x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    if (this.overlay === 'select') {
      const region = REGIONS.find(inside);
      if (region) {
        this.travelTo(region.tileset, region.label, region);
        return;
      }
      const btn = this.getSelectButtons().find(inside);
      if (!btn) return;
      if (btn.id === 'inventory' || btn.id === 'character') this.overlay = btn.id;
      else if (btn.id === 'inn') this.travelTo(INN_BACKGROUND, INN_LABEL, REGIONS[0]);
      else this.overlay = 'none';
      return;
    }
    if (this.overlay !== 'none') return;
    this.startAttack();
  }

  private travelTo(backgroundKey: string, label: string, region?: (typeof REGIONS)[number]): void {
    this.backgroundKey = backgroundKey;
    this.zoneLabel = label;
    this.overlay = 'none';
    if (region) this.currentRegion = region;
    this.updateMonsters();
  }

  private startAttack(): void {
    if (!this.player || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'attack';
    this.player.frame = 0;
    this.actionElapsed = 0;
    playClassSfx(this.classId, 'attack');

    // Damage monsters in range and in the facing direction
    for (const entity of this.entities.values()) {
      if (entity.isDead) continue;
      const dist = Math.abs(entity.x - this.player.x);
      const inFront =
        (this.player.facing === 'right' && entity.x > this.player.x) ||
        (this.player.facing === 'left' && entity.x < this.player.x);
      if (dist <= PLAYER_ATTACK_RANGE && inFront) {
        this.damageMonster(entity, PLAYER_ATTACK_DAMAGE);
      }
    }
  }

  // Plays the get_hurt animation once; future damage handling can call this too.
  private startHurt(): void {
    if (!this.player || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'get_hurt';
    this.player.frame = 0;
    this.actionElapsed = 0;
    playClassSfx(this.classId, 'hurt');
  }

  private damagePlayer(amount: number): void {
    if (!this.player || this.player.hp <= 0) return;
    this.player.hp = Math.max(0, this.player.hp - amount);
    if (this.player.hp > 0) {
      this.startHurt();
    }
  }

  private damageMonster(entity: GameEntity, amount: number): void {
    if (entity.isDead) return;
    entity.hp = Math.max(0, entity.hp - amount);
    if (entity.hp <= 0) {
      entity.isDead = true;
      entity.animation = 'death';
      entity.frame = 0;
      entity.deathElapsed = 0;
    } else {
      entity.animation = 'get_hurt';
      entity.frame = 0;
      entity.deathElapsed = 0;
    }
  }

  private respawnPlayer(): void {
    if (!this.player) return;
    this.player.hp = PLAYER_MAX_HP;
    this.player.animation = 'idle';
    this.player.frame = 0;
    this.travelTo(INN_BACKGROUND, INN_LABEL, REGIONS[0]);
    this.player.x = 640;
    this.player.y = GROUND_Y;
  }

  private respawnMonster(entity: GameEntity): void {
    const def = MONSTERS.find((m) => m.id === entity.id);
    if (!def) return;
    entity.hp = MONSTER_MAX_HP;
    entity.isDead = false;
    entity.animation = 'walk';
    entity.frame = 0;
    entity.x = def.x;
    entity.deathElapsed = 0;
    entity.attackCooldown = 0;
    if (entity.patrol) entity.patrol.dir = 1;
  }

  render(ctx: CanvasRenderingContext2D) {
    if (this.overlay !== 'none') {
      this.renderOverlay(ctx);
      return;
    }
    const background = this.game.assetLoader.get(this.backgroundKey);
    if (background) {
      if (this.backgroundKey === INN_BACKGROUND || !this.currentRegion) {
        ctx.drawImage(background, 0, 0, this.width, this.height);
      } else {
        const { srcY, srcH } = this.currentRegion;
        ctx.drawImage(background, 0, srcY, background.naturalWidth, srcH, 0, 0, this.width, this.height);
      }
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
    const labelled: { x: number; raise: number }[] = [];
    for (const entity of this.entities.values()) {
      const taken = labelled.filter((l) => Math.abs(l.x - entity.x) < 140).map((l) => l.raise);
      let raise = 0;
      while (taken.includes(raise)) raise += 16;
      labelled.push({ x: entity.x, raise });
      this.renderCharacter(ctx, entity, raise);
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
    const hp = this.player?.hp ?? PLAYER_MAX_HP;
    const maxHp = this.player?.maxHp ?? PLAYER_MAX_HP;
    this.drawBar(ctx, infoX, y + 46, 260, 16, `HP ${hp}/${maxHp}`, '#4ade80', hp / maxHp);
    this.drawBar(ctx, infoX, y + 74, 260, 16, 'MP 50/50', '#60a5fa', 1);
  }

  private drawBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    color: string,
    ratio: number
  ): void {
    ctx.fillStyle = '#1a1a0a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, ratio)), h - 4);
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

  private renderCharacter(ctx: CanvasRenderingContext2D, entity: GameEntity, labelRaise = 0) {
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
    const labelY = entity.labelAbove ? entity.y - destH - 10 - labelRaise : entity.y + 20;
    this.drawText(label, entity.x, labelY, {
      font: '12px monospace',
      color: '#fff',
      align: 'center',
    });
  }
}
