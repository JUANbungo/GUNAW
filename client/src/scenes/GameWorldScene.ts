// Game world scene — Task Bar Hero style idle ARPG.
// A party of 3 pixel heroes auto-fights dungeon stages; monsters drop chests
// with gold/gear/soul stones; every 10th stage is a boss gate costing a
// Soul Stone; gacha summons with gold. On leader death, wake up at the Inn.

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
  role?: 'leader' | 'knight' | 'priest';
  isBoss?: boolean;
  healTimer?: number;
}

interface Chest {
  x: number;
  y: number;
  timer: number;
  gold: number;
  gear: boolean;
  stone: boolean;
}

interface FloatText {
  text: string;
  x: number;
  y: number;
  timer: number;
  color: string;
}

const FRAME_COUNT = 6;
const FRAME_DURATION_MS = 100;
const ACTION_DURATION_MS = 720;
const DEATH_SEQUENCE_MS = 1200;
const INN_DURATION_MS = 2500;
const STAGE_BREAK_MS = 2000;
const CHEST_COLLECT_MS = 800;
const FLOAT_DURATION_MS = 1200;
const GROUND_Y = 600;
const HORIZON_Y = 380;
const CHARACTER_SCALE = 1.3;
const GACHA_COST = 50;

// Easy-going idle balance.
const LEADER_MAX_HP = 150;
const LEADER_DAMAGE = 15;
const LEADER_COOLDOWN = 800;
const KNIGHT_MAX_HP = 300;
const KNIGHT_DAMAGE = 8;
const PRIEST_MAX_HP = 120;
const PRIEST_DAMAGE = 5;
const MONSTER_BASE_HP = 30;
const MONSTER_HP_PER_STAGE = 5;
const MONSTER_DAMAGE = 3;
const MONSTER_COOLDOWN = 1800;
const STAGE_HEAL = 25;

export class GameWorldScene extends BaseScene {
  private game: Game;
  private classId: ClassId = 'penitente';
  private zoneId: ZoneId = 'hub_lantern';
  private player: GameEntity | null = null; // party leader
  private companions: GameEntity[] = [];
  private entities: Map<string, GameEntity> = new Map(); // monsters
  private chests: Chest[] = [];
  private floats: FloatText[] = [];
  private connected = false;
  private lastFrameTime = 0;
  private stage = 1;
  private gold = 0;
  private soulStones = 1;
  private gearCount = 0;
  private stageBreak = false;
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
    this.stage = 1;
    this.gold = 0;
    this.soulStones = 1;
    this.gearCount = 0;
    this.stageBreak = false;
    this.breakTimer = 0;
    this.inInn = false;
    this.innTimer = 0;
    this.chests = [];
    this.floats = [];

    this.player = this.makeHero('leader', this.classId, 640, GROUND_Y, LEADER_MAX_HP, LEADER_DAMAGE, LEADER_COOLDOWN);
    this.companions = [
      this.makeHero('knight', 'penitente', 570, GROUND_Y, KNIGHT_MAX_HP, KNIGHT_DAMAGE, 1000),
      this.makeHero('priest', 'ruesi', 710, GROUND_Y, PRIEST_MAX_HP, PRIEST_DAMAGE, 1200),
    ];

    this.spawnStage(this.stage);

    // TODO: Connect to Colyseus server
    // this.connectToServer();
  }

  private makeHero(
    role: 'leader' | 'knight' | 'priest',
    classId: ClassId,
    x: number,
    y: number,
    hp: number,
    damage: number,
    cooldown: number
  ): GameEntity {
    return {
      id: role,
      x,
      y,
      facing: 'left',
      animation: 'idle',
      frame: 0,
      sprites: {
        idle: `class_${classId}`,
        walk: `class_${classId}_walk`,
        attack: `class_${classId}_attack`,
        get_hurt: `class_${classId}_get_hurt`,
      },
      hp,
      maxHp: hp,
      damage,
      attackRange: role === 'leader' ? 260 : 200,
      attackCooldown: cooldown,
      attackTimer: 0,
      actionElapsed: 0,
      dead: false,
      role,
      healTimer: 0,
    };
  }

  private spawnStage(stage: number): void {
    this.entities.clear();
    this.chests = [];
    this.stageBreak = false;
    for (const c of this.companions) {
      c.dead = false;
      c.hp = c.maxHp;
      c.animation = 'idle';
    }

    if (stage % 10 === 0) {
      // Boss stage: one powerful boss plus minions.
      const boss = this.makeMonster('boss', 'ashen_halberdier', 640, 540, 150 + stage * 15, 8, 2000);
      boss.isBoss = true;
      boss.label = 'Act Boss';
      boss.labelAbove = true;
      boss.attackRange = 170;
      this.entities.set('boss', boss);
      for (let i = 0; i < 4; i++) {
        const minion = this.makeMonster(`minion_${i}`, 'ash_creeper', 300 + i * 190, GROUND_Y, MONSTER_BASE_HP, MONSTER_DAMAGE, MONSTER_COOLDOWN);
        this.entities.set(minion.id, minion);
      }
      return;
    }

    getWaveSpawns(stage).forEach((spawn, index) => {
      const monster = this.makeMonster(
        `monster_${index}`,
        spawn.type,
        spawn.x,
        spawn.y,
        MONSTER_BASE_HP + (stage - 1) * MONSTER_HP_PER_STAGE,
        MONSTER_DAMAGE,
        MONSTER_COOLDOWN
      );
      monster.patrol = { minX: spawn.patrol.minX, maxX: spawn.patrol.maxX, dir: spawn.dir, speed: spawn.speed };
      this.entities.set(monster.id, monster);
    });
  }

  private makeMonster(
    id: string,
    type: string,
    x: number,
    y: number,
    hp: number,
    damage: number,
    cooldown: number
  ): GameEntity {
    return {
      id,
      x,
      y,
      facing: 'left',
      animation: 'walk',
      frame: 0,
      sprites: {
        idle: monsterAssetKey(type, 'idle'),
        walk: monsterAssetKey(type, 'walk'),
        attack: monsterAssetKey(type, 'attack'),
        get_hurt: monsterAssetKey(type, 'get_hurt'),
        death: monsterAssetKey(type, 'death'),
      },
      hp,
      maxHp: hp,
      damage,
      attackRange: 140,
      attackCooldown: cooldown,
      attackTimer: 0,
      actionElapsed: 0,
      dead: false,
      patrol: { minX: x - 40, maxX: x + 40, dir: 1, speed: 25 },
    };
  }

  private enterInn(): void {
    this.inInn = true;
    this.innTimer = 0;
    this.stageBreak = false;
    this.entities.clear();
    this.chests = [];
  }

  private async connectToServer() {
    // STUB: Colyseus connection will be implemented here.
    this.connected = true;
  }

  exit() {
    // TODO: Leave room
  }

  private partyMembers(): GameEntity[] {
    const members: GameEntity[] = [];
    if (this.player) members.push(this.player);
    for (const c of this.companions) members.push(c);
    return members;
  }

  private float(text: string, x: number, y: number, color = '#fff'): void {
    this.floats.push({ text, x, y, timer: 0, color });
  }

  private buffParty(amount: number): void {
    for (const m of this.partyMembers()) m.damage += amount;
  }

  private doGacha(): void {
    const player = this.player;
    if (!player) return;
    if (this.gold < GACHA_COST) {
      this.float(`Need ${GACHA_COST} gold!`, player.x, player.y - 190, '#f33');
      return;
    }
    this.gold -= GACHA_COST;
    const roll = Math.random();
    if (roll < 0.5) {
      this.soulStones += 1;
      this.float('+1 Soul Stone!', player.x, player.y - 190, '#0f0');
    } else if (roll < 0.8) {
      const g = 30 + Math.floor(Math.random() * 61);
      this.gold += g;
      this.float(`+${g} gold`, player.x, player.y - 190, '#fc0');
    } else {
      this.gearCount += 1;
      this.buffParty(1);
      this.float('Rare Gear! +1 DMG', player.x, player.y - 190, '#0ff');
    }
  }

  update(deltaTime: number) {
    const player = this.player;
    if (!player) return;

    // Update floating texts.
    for (const f of this.floats) f.timer += deltaTime;
    this.floats = this.floats.filter((f) => f.timer < FLOAT_DURATION_MS);

    // At the Inn: rest, revive the party, then retry the current stage.
    if (this.inInn) {
      this.innTimer += deltaTime;
      if (this.innTimer >= INN_DURATION_MS) {
        this.inInn = false;
        for (const m of this.partyMembers()) {
          m.dead = false;
          m.hp = m.maxHp;
          m.animation = 'idle';
          m.frame = 0;
        }
        player.x = 640;
        player.y = GROUND_Y;
        player.attackTimer = 0;
        this.spawnStage(this.stage);
      }
      return;
    }

    // Death sequence: collapse for a moment, then wake up at the Inn.
    if (player.dead) {
      player.actionElapsed += deltaTime;
      if (player.actionElapsed >= DEATH_SEQUENCE_MS) this.enterInn();
      return;
    }

    // Stage flow: clear all monsters to advance. Boss stages need a Soul Stone.
    if (this.stageBreak) {
      this.breakTimer += deltaTime;
      if (this.breakTimer >= STAGE_BREAK_MS) {
        const next = this.stage + 1;
        if (next % 10 === 0 && this.soulStones === 0) {
          if (this.gold >= GACHA_COST) this.doGacha();
          if (this.soulStones === 0) {
            this.float(`Need Soul Stone! Farming stage ${this.stage}`, player.x, player.y - 190, '#f80');
            this.spawnStage(this.stage);
            return;
          }
        }
        // Entering a boss stage consumes one Soul Stone.
        if (next % 10 === 0) this.soulStones -= 1;
        this.stage = next;
        this.spawnStage(this.stage);
      }
    } else if (this.entities.size === 0) {
      this.stageBreak = true;
      this.breakTimer = 0;
      for (const m of this.partyMembers()) {
        if (!m.dead) m.hp = Math.min(m.maxHp, m.hp + STAGE_HEAL);
      }
    }

    this.updateAction(player, deltaTime);

    // Idle game: the leader automatically attacks the nearest monster in range.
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

    // Companions: follow formation, auto-attack; the Priest heals instead.
    for (const c of this.companions) {
      if (c.dead) continue;
      this.updateAction(c, deltaTime);
      const offsetX = c.role === 'knight' ? -70 : 70;
      const dx = player.x + offsetX - c.x;
      if (Math.abs(dx) > 10) {
        c.x += Math.sign(dx) * Math.min(Math.abs(dx), (120 * deltaTime) / 1000);
        c.facing = dx < 0 ? 'left' : 'right';
        if (c.animation !== 'attack' && c.animation !== 'get_hurt') c.animation = 'walk';
      } else if (c.animation === 'walk') {
        c.animation = 'idle';
      }

      if (c.role === 'priest') {
        c.healTimer = (c.healTimer ?? 0) + deltaTime;
        if (c.healTimer >= 3000) {
          c.healTimer = 0;
          const wounded = this.partyMembers()
            .filter((m) => !m.dead && m.hp < m.maxHp)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
          if (wounded) {
            wounded.hp = Math.min(wounded.maxHp, wounded.hp + 12);
            this.float('+12 HP', wounded.x, wounded.y - 170, '#0f0');
          }
        }
        continue;
      }

      c.attackTimer += deltaTime;
      if (c.attackTimer >= c.attackCooldown && c.animation !== 'attack' && c.animation !== 'get_hurt') {
        const target = this.nearestMonster(c);
        if (target) {
          c.facing = target.x < c.x ? 'left' : 'right';
          c.animation = 'attack';
          c.frame = 0;
          c.actionElapsed = 0;
          c.attackTimer = 0;
          this.damageMonster(target, c.damage);
        }
      }
    }

    // Monsters: fight the nearest party member, otherwise patrol.
    const members = this.partyMembers().filter((m) => !m.dead);
    for (const entity of this.entities.values()) {
      if (entity.dead) {
        entity.actionElapsed += deltaTime;
        continue;
      }
      this.updateAction(entity, deltaTime);

      let target: GameEntity | null = null;
      let nearestDist = Infinity;
      for (const m of members) {
        const d = Math.hypot(entity.x - m.x, entity.y - m.y);
        if (d < nearestDist) {
          nearestDist = d;
          target = m;
        }
      }

      if (target && nearestDist <= entity.attackRange) {
        entity.facing = target.x < entity.x ? 'left' : 'right';
        entity.attackTimer += deltaTime;
        if (entity.attackTimer >= entity.attackCooldown && entity.animation !== 'attack') {
          entity.animation = 'attack';
          entity.frame = 0;
          entity.actionElapsed = 0;
          entity.attackTimer = 0;
          target.hp = Math.max(0, target.hp - entity.damage);
          if (target.hp === 0) {
            target.dead = true;
            target.animation = 'get_hurt';
            target.frame = 0;
            target.actionElapsed = 0;
            if (target.role !== 'leader') this.float(`${target.role} is down!`, target.x, target.y - 170, '#f33');
          } else if (target.animation !== 'attack') {
            target.animation = 'get_hurt';
            target.frame = 0;
            target.actionElapsed = 0;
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

    // Chests: auto-collect after a short delay.
    for (const chest of this.chests) {
      chest.timer += deltaTime;
      if (chest.timer >= CHEST_COLLECT_MS) {
        this.gold += chest.gold;
        this.float(`+${chest.gold} gold`, chest.x, chest.y - 40, '#fc0');
        if (chest.gear) {
          this.gearCount += 1;
          this.buffParty(1);
          this.float('Gear found! +1 DMG', chest.x, chest.y - 60, '#0ff');
        }
        if (chest.stone) {
          this.soulStones += 1;
          this.float('+1 Soul Stone!', chest.x, chest.y - 60, '#0f0');
        }
      }
    }
    this.chests = this.chests.filter((c) => c.timer < CHEST_COLLECT_MS);

    // Animate frames at ~10 FPS for every entity.
    this.lastFrameTime += deltaTime;
    if (this.lastFrameTime >= FRAME_DURATION_MS) {
      this.lastFrameTime = 0;
      for (const m of this.partyMembers()) m.frame = (m.frame + 1) % FRAME_COUNT;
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

  private nearestMonster(member: GameEntity): GameEntity | null {
    let nearest: GameEntity | null = null;
    let nearestDist = member.attackRange;
    for (const entity of this.entities.values()) {
      if (entity.dead) continue;
      const dist = Math.hypot(member.x - entity.x, member.y - entity.y);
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
      // Every slain monster drops a chest; bosses drop a Soul Stone chest.
      this.chests.push({
        x: target.x,
        y: target.y,
        timer: 0,
        gold: 5 + Math.floor(Math.random() * 16),
        gear: Math.random() < 0.2,
        stone: target.isBoss === true,
      });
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
    if (key === 'g' || key === 'G') {
      this.doGacha();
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

    // Stage HUD: acts and stages, boss every 10th stage.
    const act = Math.floor((this.stage - 1) / 10) + 1;
    this.drawText(`Act ${act} - Stage ${this.stage}`, this.width / 2, 40, {
      font: 'bold 24px "Times New Roman", serif',
      color: '#c0a060',
      align: 'center',
    });
    this.drawText(`Gold: ${this.gold} | Stones: ${this.soulStones} | Gear: ${this.gearCount}`, this.width / 2, 68, {
      font: '16px monospace',
      color: '#fff',
      align: 'center',
    });
    if (this.stage % 10 === 0) {
      this.drawText('BOSS STAGE', this.width / 2, 96, {
        font: 'bold 18px monospace',
        color: '#f33',
        align: 'center',
      });
    }
    if (this.stageBreak) {
      this.drawText(`Stage cleared! +${STAGE_HEAL} HP`, this.width / 2, 96, {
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

    // Render monsters, farther rows (smaller y) first for depth.
    const sorted = [...this.entities.values()].sort((a, b) => a.y - b.y);
    for (const entity of sorted) {
      this.renderCharacter(ctx, entity);
    }

    // Chests on the ground.
    for (const chest of this.chests) {
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(chest.x - 12, chest.y - 24, 24, 18);
      ctx.fillStyle = '#fc0';
      ctx.fillRect(chest.x - 12, chest.y - 24, 24, 5);
      ctx.fillRect(chest.x - 3, chest.y - 19, 6, 8);
    }

    // Party: companions then leader.
    for (const c of this.companions) {
      if (!c.dead) this.renderCharacter(ctx, c);
    }
    if (this.player) {
      this.renderCharacter(ctx, this.player);
    }

    // Floating texts.
    for (const f of this.floats) {
      const rise = (f.timer / FLOAT_DURATION_MS) * 30;
      this.drawText(f.text, f.x, f.y - rise, {
        font: '14px monospace',
        color: f.color,
        align: 'center',
      });
    }

    // Controls hint
    this.drawText('Auto-battle ON · G: Gacha (50g) · WASD to move', 20, this.height - 20, {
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
    this.drawText('Resting... the party is healed.', this.width / 2, this.height / 2 - 20, {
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
    // Pseudo-3D depth: farther entities (smaller y) render smaller. Bosses are huge.
    const depthScale =
      (0.7 + 0.3 * Math.max(0, Math.min(1, (entity.y - 450) / 150))) * CHARACTER_SCALE * (entity.isBoss ? 1.6 : 1);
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
      ctx.fillStyle = entity.role ? '#0f0' : '#f33';
      ctx.fillRect(barX, barY, barW * (entity.hp / entity.maxHp), 5);
    }

    // Name label (hordes stay label-free to avoid clutter).
    const label = entity.label ?? (entity.id === 'local' || entity.role === 'leader' ? 'You' : undefined);
    if (label) {
      const labelY = entity.labelAbove ? entity.y - destH - 24 : entity.y + 20;
      this.drawText(label, entity.x, labelY, {
        font: '12px monospace',
        color: '#fff',
        align: 'center',
      });
    }
  }
}
