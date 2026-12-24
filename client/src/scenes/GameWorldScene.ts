// Game world scene — solo idle auto-battler with class switching.
// One fully automatic character: auto-moves toward monsters, auto-attacks,
// gains XP and levels up. Four classes with distinct strengths and
// weaknesses; switch in-game via the character panel (C, keys 1-4).
// Gear items drop with stats and rarity (Epic 1%, Rare 5%); equip them
// from the inventory (I, keys 1-8). Hotkeys: C = character, I = inventory,
// G = gacha, M/Esc = main menu. On death, wake up at the Inn.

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
  mana: number;
  maxMana: number;
  damage: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  actionElapsed: number;
  dead: boolean;
  isBoss?: boolean;
}

interface HeroStats {
  level: number;
  xp: number;
  defense: number;
}

interface InventoryItem {
  name: string;
  rarity: 'Common' | 'Rare' | 'Epic';
  slot: 'weapon' | 'armor';
  attack: number;
  defense: number;
  hp: number;
  equipped: boolean;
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

interface Projectile {
  x: number;
  y: number;
  target: GameEntity | null;
  lastX: number;
  lastY: number;
  speed: number;
  assetKey: string;
  damage: number;
  frame: number;
  frameTimer: number;
  facing: 'left' | 'right';
  done: boolean;
}

interface PendingHit {
  timer: number;
  target: GameEntity;
  damage: number;
}

// Ranged classes fire projectiles; melee classes hit up close.
const CLASS_PROJECTILES: Partial<Record<ClassId, { key: string; speed: number }>> = {
  dhanur: { key: 'proj_arrow', speed: 420 },
  ruesi: { key: 'proj_fireball', speed: 300 },
};
const RANGED_RANGE = 260;
const MELEE_RANGE = 100;
const MELEE_HIT_DELAY_MS = 250;

// Class trade-offs: tanks hit hard and take hits; ranged classes are fragile
// but attack from safety.
interface ClassDef {
  name: string;
  maxHp: number;
  maxMana: number;
  damage: number;
  defense: number;
  cooldown: number;
  range: number;
}

const CLASSES: Record<ClassId, ClassDef> = {
  penitente: { name: 'Penitente', maxHp: 180, maxMana: 100, damage: 15, defense: 5, cooldown: 800, range: MELEE_RANGE },
  bayang: { name: 'Bayang', maxHp: 130, maxMana: 80, damage: 18, defense: 3, cooldown: 600, range: MELEE_RANGE },
  dhanur: { name: 'Dhanur', maxHp: 110, maxMana: 120, damage: 12, defense: 2, cooldown: 800, range: RANGED_RANGE },
  ruesi: { name: 'Ruesi', maxHp: 100, maxMana: 150, damage: 16, defense: 1, cooldown: 900, range: RANGED_RANGE },
};
const CLASS_ORDER: ClassId[] = ['penitente', 'bayang', 'dhanur', 'ruesi'];

const FRAME_COUNT = 6;
const FRAME_DURATION_MS = 100;
const ACTION_DURATION_MS = 720;
const DEATH_SEQUENCE_MS = 1200;
const INN_DURATION_MS = 2500;
const STAGE_BREAK_MS = 2000;
const CHEST_COLLECT_MS = 800;
const FLOAT_DURATION_MS = 1200;
const GROUND_Y = 600;
const CHARACTER_SCALE = 1.0;
const GACHA_COST = 50;
const MANA_REGEN_PER_SEC = 6;
const MANA_ON_KILL = 10;

const MONSTER_BASE_HP = 30;
const MONSTER_HP_PER_STAGE = 5;
const MONSTER_DAMAGE = 3;
const MONSTER_COOLDOWN = 1800;
const STAGE_HEAL = 25;

const WEAPON_NAMES = ['Rusty Blade', 'Iron Sword', 'Elven Bow', 'Dark Staff', 'Viper Fang'];
const ARMOR_NAMES = ['Leather Vest', 'Chain Mail', 'Shadow Cloak', 'Knight Plate'];
const RARITY_PREFIX: Record<InventoryItem['rarity'], string> = {
  Common: '',
  Rare: 'Sharpened ',
  Epic: 'Legendary ',
};

export class GameWorldScene extends BaseScene {
  private game: Game;
  private classId: ClassId = 'penitente';
  private zoneId: ZoneId = 'hub_lantern';
  private player: GameEntity | null = null;
  private stats: HeroStats = { level: 1, xp: 0, defense: 0 };
  private inventory: InventoryItem[] = [];
  private entities: Map<string, GameEntity> = new Map(); // monsters
  private chests: Chest[] = [];
  private floats: FloatText[] = [];
  private projectiles: Projectile[] = [];
  private pendingHits: PendingHit[] = [];
  private connected = false;
  private lastFrameTime = 0;
  private stage = 1;
  private gold = 0;
  private soulStones = 1;
  private stageBreak = false;
  private breakTimer = 0;
  private inInn = false;
  private innTimer = 0;
  private showCharacter = false;
  private showInventory = false;
  private classPortraitRects: { classId: ClassId; x: number; y: number; size: number }[] = [];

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
    this.stageBreak = false;
    this.breakTimer = 0;
    this.inInn = false;
    this.innTimer = 0;
    this.showCharacter = false;
    this.showInventory = false;
    this.chests = [];
    this.floats = [];
    this.projectiles = [];
    this.pendingHits = [];
    this.inventory = [];
    this.stats = { level: 1, xp: 0, defense: 0 };

    this.player = {
      id: 'local',
      x: 640,
      y: GROUND_Y,
      facing: 'left',
      animation: 'idle',
      frame: 0,
      sprites: this.classSprites(this.classId),
      hp: 1,
      maxHp: 1,
      mana: 0,
      maxMana: 1,
      damage: 1,
      attackRange: MELEE_RANGE,
      attackCooldown: 800,
      attackTimer: 0,
      actionElapsed: 0,
      dead: false,
    };
    this.recomputeStats();
    this.player.hp = this.player.maxHp;
    this.player.mana = this.player.maxMana;

    this.spawnStage(this.stage);

    // TODO: Connect to Colyseus server
    // this.connectToServer();
  }

  private classSprites(classId: ClassId): GameEntity['sprites'] {
    return {
      idle: `class_${classId}`,
      walk: `class_${classId}_walk`,
      attack: `class_${classId}_attack`,
      get_hurt: `class_${classId}_get_hurt`,
    };
  }

  /** Recompute derived stats from class, level and equipped gear. */
  private recomputeStats(): void {
    const player = this.player;
    if (!player) return;
    const cls = CLASSES[this.classId];
    const level = this.stats.level;
    const weapon = this.inventory.find((i) => i.equipped && i.slot === 'weapon');
    const armor = this.inventory.find((i) => i.equipped && i.slot === 'armor');
    player.maxHp = cls.maxHp + (level - 1) * 10 + (armor?.hp ?? 0);
    player.maxMana = cls.maxMana + (level - 1) * 5;
    player.damage = cls.damage + (level - 1) * 2 + (weapon?.attack ?? 0);
    this.stats.defense = cls.defense + (level - 1) + (armor?.defense ?? 0);
    player.attackRange = cls.range;
    player.attackCooldown = cls.cooldown;
    player.hp = Math.min(player.hp, player.maxHp);
    player.mana = Math.min(player.mana, player.maxMana);
  }

  private switchClass(classId: ClassId): void {
    const player = this.player;
    if (!player || classId === this.classId) return;
    const hpRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
    const manaRatio = player.maxMana > 0 ? player.mana / player.maxMana : 1;
    this.classId = classId;
    player.sprites = this.classSprites(classId);
    this.recomputeStats();
    player.hp = Math.max(1, Math.round(player.maxHp * hpRatio));
    player.mana = Math.round(player.maxMana * manaRatio);
    this.float(`Switched to ${CLASSES[classId].name}!`, player.x, player.y - 190, '#0ff');
  }

  private spawnStage(stage: number): void {
    this.entities.clear();
    this.chests = [];
    this.projectiles = [];
    this.pendingHits = [];
    this.stageBreak = false;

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
      mana: 0,
      maxMana: 0,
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
    this.projectiles = [];
    this.pendingHits = [];
  }

  private async connectToServer() {
    // STUB: Colyseus connection will be implemented here.
    this.connected = true;
  }

  exit() {
    // TODO: Leave room
  }

  private xpToNext(level: number): number {
    return 50 + (level - 1) * 25;
  }

  private float(text: string, x: number, y: number, color = '#fff'): void {
    this.floats.push({ text, x, y, timer: 0, color });
  }

  private doGacha(): void {
    const player = this.player;
    if (!player) return;
    if (this.gold < GACHA_COST) {
      this.float(`Need ${GACHA_COST} gold!`, player.x, player.y - 190, '#f33');
      return;
    }
    this.gold -= GACHA_COST;
    this.game.sfx?.play('sfx_skill', 0.8);
    const roll = Math.random();
    if (roll < 0.5) {
      this.soulStones += 1;
      this.float('+1 Soul Stone!', player.x, player.y - 190, '#0f0');
    } else if (roll < 0.8) {
      const g = 30 + Math.floor(Math.random() * 61);
      this.gold += g;
      this.float(`+${g} gold`, player.x, player.y - 190, '#fc0');
    } else {
      this.addGear();
      this.float('Rare Gear!', player.x, player.y - 190, '#0ff');
    }
  }

  /** Roll a gear item: Epic 1%, Rare 5%, Common 94%. */
  private rollGear(): InventoryItem {
    const roll = Math.random();
    const rarity: InventoryItem['rarity'] = roll < 0.01 ? 'Epic' : roll < 0.06 ? 'Rare' : 'Common';
    const slot: InventoryItem['slot'] = Math.random() < 0.5 ? 'weapon' : 'armor';
    const mult = rarity === 'Epic' ? 3 : rarity === 'Rare' ? 2 : 1;
    const stat = mult * (1 + Math.floor(Math.random() * 2));
    const names = slot === 'weapon' ? WEAPON_NAMES : ARMOR_NAMES;
    const base = names[Math.floor(Math.random() * names.length)];
    return {
      name: RARITY_PREFIX[rarity] + base,
      rarity,
      slot,
      attack: slot === 'weapon' ? stat : 0,
      defense: slot === 'armor' ? stat : 0,
      hp: slot === 'armor' ? mult * 5 : 0,
      equipped: false,
    };
  }

  private addGear(): void {
    this.inventory.push(this.rollGear());
  }

  private toggleEquip(item: InventoryItem): void {
    if (item.equipped) {
      item.equipped = false;
    } else {
      const other = this.inventory.find((i) => i.equipped && i.slot === item.slot);
      if (other) other.equipped = false;
      item.equipped = true;
    }
    this.recomputeStats();
  }

  private gainXp(amount: number): void {
    const player = this.player;
    if (!player) return;
    this.stats.xp += amount;
    while (this.stats.xp >= this.xpToNext(this.stats.level)) {
      this.stats.xp -= this.xpToNext(this.stats.level);
      this.stats.level += 1;
      this.recomputeStats();
      player.hp = player.maxHp;
      player.mana = player.maxMana;
      this.game.sfx?.play('sfx_skill', 0.7);
      this.float(`Level up! Lv ${this.stats.level}`, player.x, player.y - 200, '#fc0');
    }
  }

  update(deltaTime: number) {
    const player = this.player;
    if (!player) return;

    for (const f of this.floats) f.timer += deltaTime;
    this.floats = this.floats.filter((f) => f.timer < FLOAT_DURATION_MS);

    // At the Inn: rest, then retry the current stage at full HP.
    if (this.inInn) {
      this.innTimer += deltaTime;
      if (this.innTimer >= INN_DURATION_MS) {
        this.inInn = false;
        player.x = 640;
        player.y = GROUND_Y;
        player.hp = player.maxHp;
        player.mana = player.maxMana;
        player.dead = false;
        player.animation = 'idle';
        player.frame = 0;
        player.attackTimer = 0;
        this.spawnStage(this.stage);
      }
      return;
    }

    // Overlays pause the action.
    if (this.showCharacter || this.showInventory) return;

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
      player.hp = Math.min(player.maxHp, player.hp + STAGE_HEAL);
    }

    this.updateAction(player, deltaTime);

    // Mana regenerates over time during battle.
    player.mana = Math.min(player.maxMana, player.mana + (MANA_REGEN_PER_SEC * deltaTime) / 1000);

    // Fully automatic: move toward the nearest monster and auto-attack.
    const target = this.nearestMonster(player);
    if (target) {
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      player.facing = dx < 0 ? 'left' : 'right';
      const stopDist = player.attackRange * 0.7;
      if (dist > stopDist) {
        const step = (70 * deltaTime) / 1000;
        player.x += (dx / dist) * step;
        player.y += (dy / dist) * step;
        player.x = Math.max(90, Math.min(1190, player.x));
        player.y = Math.max(190, Math.min(GROUND_Y, player.y));
        if (player.animation !== 'attack' && player.animation !== 'get_hurt') player.animation = 'walk';
      } else if (player.animation === 'walk') {
        player.animation = 'idle';
      }
      if (dist <= player.attackRange) {
        player.attackTimer += deltaTime;
        if (
          player.attackTimer >= player.attackCooldown &&
          player.animation !== 'attack' &&
          player.animation !== 'get_hurt'
        ) {
          this.startAttack();
          player.attackTimer = 0;
          const proj = CLASS_PROJECTILES[this.classId];
          if (proj) {
          // Ranged: fire a projectile that homes in on the target.
          this.projectiles.push({
            x: player.x,
            y: player.y - 70,
            target,
            lastX: target.x,
            lastY: target.y - 70,
            speed: proj.speed,
            assetKey: proj.key,
            damage: player.damage,
            frame: 0,
            frameTimer: 0,
            facing: player.facing,
            done: false,
          });
        } else {
          // Melee: the hit lands mid-swing.
          this.pendingHits.push({ timer: MELEE_HIT_DELAY_MS, target, damage: player.damage });
        }
      }
      }
    } else if (player.animation === 'walk') {
      player.animation = 'idle';
    }

    // Monsters fight the hero, otherwise patrol.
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
        entity.facing = dx < 0 ? 'left' : 'right';
        entity.attackTimer += deltaTime;
        if (entity.attackTimer >= entity.attackCooldown && entity.animation !== 'attack') {
          entity.animation = 'attack';
          entity.frame = 0;
          entity.actionElapsed = 0;
          entity.attackTimer = 0;
          const dmg = Math.max(1, entity.damage - this.stats.defense);
          player.hp = Math.max(0, player.hp - dmg);
          this.game.sfx?.play(`${this.classId}_hurt`, 0.7);
          if (entity.isBoss) this.game.sfx?.play('sfx_attack', 0.8);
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

    // Pending melee hits land mid-swing.
    for (const hit of this.pendingHits) {
      hit.timer -= deltaTime;
      if (hit.timer <= 0 && !hit.target.dead) {
        this.damageMonster(hit.target, hit.damage);
        this.float('Hit!', hit.target.x, hit.target.y - 120, '#fff');
      }
    }
    this.pendingHits = this.pendingHits.filter((h) => h.timer > 0);

    // Projectiles home in on their target and deal damage on arrival.
    for (const p of this.projectiles) {
      if (p.target && !p.target.dead) {
        p.lastX = p.target.x;
        p.lastY = p.target.y - 70;
      }
      const dx = p.lastX - p.x;
      const dy = p.lastY - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const step = (p.speed * deltaTime) / 1000;
      p.facing = dx < 0 ? 'left' : 'right';
      p.frameTimer += deltaTime;
      if (p.frameTimer >= 60) {
        p.frameTimer = 0;
        p.frame = (p.frame + 1) % FRAME_COUNT;
      }
      if (dist <= step + 12) {
        if (p.target && !p.target.dead) {
          this.damageMonster(p.target, p.damage);
          this.float('Hit!', p.lastX, p.lastY - 40, '#fc0');
        }
        p.done = true;
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);

    // Chests: auto-collect after a short delay.
    for (const chest of this.chests) {
      chest.timer += deltaTime;
      if (chest.timer >= CHEST_COLLECT_MS) {
        this.gold += chest.gold;
        this.float(`+${chest.gold} gold`, chest.x, chest.y - 40, '#fc0');
        if (chest.gear) this.addGear();
        if (chest.stone) {
          this.soulStones += 1;
          this.float('+1 Soul Stone!', chest.x, chest.y - 60, '#0f0');
        }
      }
    }
    this.chests = this.chests.filter((c) => c.timer < CHEST_COLLECT_MS);

    // Animate frames at ~10 FPS.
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

  private nearestMonster(member: GameEntity): GameEntity | null {
    // Aggro: nearest living monster overall, regardless of attack range.
    let nearest: GameEntity | null = null;
    let nearestDist = Infinity;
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
      this.game.sfx?.play('sfx_death', target.isBoss ? 1 : 0.6);
      this.gainXp(target.isBoss ? 50 : 10);
      if (this.player) {
        this.player.mana = Math.min(this.player.maxMana, this.player.mana + MANA_ON_KILL);
      }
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
    if (!this.player || this.inInn) return;
    if (key === 'm' || key === 'M' || key === 'Escape') {
      this.game.onExitToMenu?.();
      return;
    }
    if (key === 'c' || key === 'C') {
      this.showCharacter = !this.showCharacter;
      this.showInventory = false;
      return;
    }
    if (key === 'i' || key === 'I') {
      this.showInventory = !this.showInventory;
      this.showCharacter = false;
      return;
    }
    if (key === 'g' || key === 'G') {
      this.doGacha();
      return;
    }
    // Number keys are contextual: class switch in the character panel,
    // equip/unequip in the inventory panel.
    const num = Number(key);
    if (Number.isInteger(num) && num >= 1 && num <= 8) {
      if (this.showCharacter) {
        const classId = CLASS_ORDER[num - 1];
        if (classId) this.switchClass(classId);
      } else if (this.showInventory) {
        const item = this.inventory[num - 1];
        if (item) this.toggleEquip(item);
      }
    }
  }

  handleClick(x: number, y: number): void {
    // Fully automatic combat: clicks are only used to pick a class
    // from the character panel's portrait row.
    if (!this.showCharacter) return;
    const hit = this.classPortraitRects.find(
      (r) => x >= r.x && x <= r.x + r.size && y >= r.y && y <= r.y + r.size
    );
    if (hit) {
      this.switchClass(hit.classId);
      this.showCharacter = false;
    }
  }

  private startAttack(): void {
    if (!this.player || this.player.dead || this.player.animation === 'attack' || this.player.animation === 'get_hurt') return;
    this.player.animation = 'attack';
    this.player.frame = 0;
    this.player.actionElapsed = 0;
    this.game.sfx?.play(`${this.classId}_attack`, 0.8);
  }

  render(ctx: CanvasRenderingContext2D) {
    if (this.inInn) {
      this.renderInn(ctx);
      return;
    }

    // New pixel-art dungeon map background.
    const bg = this.game.assetLoader.get('map_bg');
    if (bg) {
      ctx.drawImage(bg, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = '#141018';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Stage HUD: acts and stages, boss every 10th stage.
    const act = Math.floor((this.stage - 1) / 10) + 1;
    this.drawText(`Act ${act} - Stage ${this.stage}`, this.width / 2, 40, {
      font: 'bold 24px "Times New Roman", serif',
      color: '#c0a060',
      align: 'center',
    });
    this.drawText(
      `Lv ${this.stats.level} ${CLASSES[this.classId].name} | Gold: ${this.gold} | Stones: ${this.soulStones} | Items: ${this.inventory.length}`,
      this.width / 2,
      68,
      { font: '16px monospace', color: '#fff', align: 'center' }
    );
    // XP bar under the HUD.
    const xpWidth = 200;
    const xpX = this.width / 2 - xpWidth / 2;
    ctx.fillStyle = '#101018';
    ctx.fillRect(xpX, 82, xpWidth, 6);
    ctx.fillStyle = '#0f0';
    ctx.fillRect(xpX, 82, xpWidth * (this.stats.xp / this.xpToNext(this.stats.level)), 6);
    if (this.stage % 10 === 0) {
      this.drawText('BOSS STAGE', this.width / 2, 104, {
        font: 'bold 18px monospace',
        color: '#f33',
        align: 'center',
      });
    }
    if (this.stageBreak) {
      this.drawText(`Stage cleared! +${STAGE_HEAL} HP`, this.width / 2, 104, {
        font: '16px monospace',
        color: '#0f0',
        align: 'center',
      });
    }

    // Left-side hero HUD: portrait with HP and Mana bars.
    this.renderHeroHud(ctx);

    // Connection status
    this.drawText(
      this.connected ? '● SERVER CONNECTED' : '○ OFFLINE (stub)',
      this.width - 20,
      40,
      { font: '14px monospace', color: this.connected ? '#0f0' : '#f80', align: 'right' }
    );

    // Chests on the ground.
    for (const chest of this.chests) {
      ctx.fillStyle = '#5a3a1a';
      ctx.fillRect(chest.x - 12, chest.y - 24, 24, 18);
      ctx.fillStyle = '#fc0';
      ctx.fillRect(chest.x - 12, chest.y - 24, 24, 5);
      ctx.fillRect(chest.x - 3, chest.y - 19, 6, 8);
    }

    // Monsters, farther rows (smaller y) first for depth.
    const sorted = [...this.entities.values()].sort((a, b) => a.y - b.y);
    for (const entity of sorted) {
      this.renderCharacter(ctx, entity);
    }

    // Hero.
    if (this.player) {
      this.renderCharacter(ctx, this.player);
    }

    // Projectiles in flight.
    for (const p of this.projectiles) {
      const img = this.game.assetLoader.get(p.assetKey);
      if (!img) continue;
      const fw = img.naturalWidth / FRAME_COUNT;
      const fh = img.naturalHeight;
      ctx.save();
      if (p.facing === 'left') {
        ctx.translate(p.x, p.y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, p.frame * fw, 0, fw, fh, -fw / 2, -fh / 2, fw, fh);
      } else {
        ctx.drawImage(img, p.frame * fw, 0, fw, fh, p.x - fw / 2, p.y - fh / 2, fw, fh);
      }
      ctx.restore();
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

    // Overlays.
    if (this.showCharacter) this.renderCharacterPanel(ctx);
    if (this.showInventory) this.renderInventoryPanel(ctx);

    // Controls hint
    this.drawText('Auto-battle ON · C: Character · I: Inventory · G: Gacha · M: Menu', 20, this.height - 20, {
      font: '14px monospace',
      color: '#555',
    });
  }

  private renderCharacterPanel(ctx: CanvasRenderingContext2D): void {
    const player = this.player;
    const w = 520;
    const h = 370;
    const x = this.width / 2 - w / 2;
    const y = this.height / 2 - h / 2;
    ctx.fillStyle = 'rgba(10, 8, 16, 0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    const lines = [
      'CHARACTER',
      `Class: ${CLASSES[this.classId].name}`,
      `Level: ${this.stats.level}   HP: ${Math.ceil(player?.hp ?? 0)} / ${player?.maxHp ?? 0}`,
      `Mana: ${Math.floor(player?.mana ?? 0)} / ${player?.maxMana ?? 0}`,
      `Attack: ${player?.damage ?? 0}   Defense: ${this.stats.defense}`,
      `XP: ${this.stats.xp} / ${this.xpToNext(this.stats.level)}`,
      `Gold: ${this.gold}   Stones: ${this.soulStones}`,
      '',
      'Click a portrait to switch class (or keys 1-4):',
    ];
    lines.forEach((line, i) => {
      this.drawText(line, x + 24, y + 34 + i * 22, {
        font: i === 0 ? 'bold 20px "Times New Roman", serif' : '15px monospace',
        color: i === 0 ? '#c0a060' : '#fff',
      });
    });

    // Portrait row: adjacent class portraits, click to switch.
    this.classPortraitRects = [];
    const size = 96;
    const px = x + (w - size * CLASS_ORDER.length) / 2;
    const py = y + 226;
    CLASS_ORDER.forEach((id, i) => {
      const rx = px + i * size;
      const img = this.game.assetLoader.get(`portrait_${id}`);
      if (img) {
        ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, rx, py, size, size);
      } else {
        ctx.fillStyle = '#222';
        ctx.fillRect(rx, py, size, size);
      }
      const active = id === this.classId;
      ctx.strokeStyle = active ? '#0ff' : '#4a3a22';
      ctx.lineWidth = active ? 3 : 1;
      ctx.strokeRect(rx, py, size, size);
      this.drawText(`${i + 1}. ${CLASSES[id].name}`, rx + size / 2, py + size + 18, {
        font: '12px monospace',
        color: active ? '#0ff' : '#fff',
        align: 'center',
      });
      this.classPortraitRects.push({ classId: id, x: rx, y: py, size });
    });
    this.drawText('C to close', x + w - 24, y + h - 16, {
      font: '12px monospace',
      color: '#888',
      align: 'right',
    });
  }

  /** Left-side hero HUD: class portrait with HP and Mana bars. */
  private renderHeroHud(ctx: CanvasRenderingContext2D): void {
    const player = this.player;
    if (!player) return;
    const x = 20;
    const y = 20;
    const size = 96;

    ctx.fillStyle = 'rgba(10, 8, 16, 0.85)';
    ctx.fillRect(x - 4, y - 4, size + 8, size + 8);
    const img = this.game.assetLoader.get(`portrait_${this.classId}`);
    if (img) {
      ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, x, y, size, size);
    }
    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, y - 4, size + 8, size + 8);

    const barX = x + size + 12;
    const barW = 180;
    this.drawText(`${CLASSES[this.classId].name}  Lv ${this.stats.level}`, barX, y + 14, {
      font: 'bold 16px monospace',
      color: '#e8d9b0',
    });

    const hpY = y + 26;
    ctx.fillStyle = '#301010';
    ctx.fillRect(barX, hpY, barW, 14);
    ctx.fillStyle = '#3fbf3f';
    ctx.fillRect(barX, hpY, barW * (player.maxHp > 0 ? player.hp / player.maxHp : 0), 14);
    this.drawText(`HP ${Math.ceil(player.hp)} / ${player.maxHp}`, barX + barW + 8, hpY + 12, {
      font: '12px monospace',
      color: '#fff',
    });

    const mpY = hpY + 20;
    ctx.fillStyle = '#101830';
    ctx.fillRect(barX, mpY, barW, 14);
    ctx.fillStyle = '#3a6ff0';
    ctx.fillRect(barX, mpY, barW * (player.maxMana > 0 ? player.mana / player.maxMana : 0), 14);
    this.drawText(`MP ${Math.floor(player.mana)} / ${player.maxMana}`, barX + barW + 8, mpY + 12, {
      font: '12px monospace',
      color: '#fff',
    });
  }

  private renderInventoryPanel(ctx: CanvasRenderingContext2D): void {
    const w = 460;
    const h = 320;
    const x = this.width / 2 - w / 2;
    const y = this.height / 2 - h / 2;
    ctx.fillStyle = 'rgba(10, 8, 16, 0.92)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    this.drawText('INVENTORY', x + 24, y + 34, {
      font: 'bold 20px "Times New Roman", serif',
      color: '#c0a060',
    });
    if (this.inventory.length === 0) {
      this.drawText('Empty. Kill monsters to find gear!', x + 24, y + 74, { font: '16px monospace', color: '#fff' });
    }
    this.inventory.slice(0, 8).forEach((item, i) => {
      const stats =
        item.slot === 'weapon'
          ? `+${item.attack} ATK`
          : `+${item.defense} DEF +${item.hp} HP`;
      const color = item.rarity === 'Epic' ? '#0ff' : item.rarity === 'Rare' ? '#0f0' : '#fff';
      this.drawText(`${i + 1}. ${item.name} [${item.rarity}] ${stats}${item.equipped ? ' [E]' : ''}`, x + 24, y + 74 + i * 26, {
        font: '15px monospace',
        color,
      });
    });
    this.drawText('1-8 equip/unequip · I to close', x + 24, y + h - 24, { font: '14px monospace', color: '#888' });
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
    this.drawText('Resting... you are healed.', this.width / 2, this.height / 2 - 20, {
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
    // Native pixel size; bosses are bigger.
    const depthScale = CHARACTER_SCALE * (entity.isBoss ? 1.6 : 1);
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

    // Name label (monsters stay label-free except bosses).
    const label = entity.label ?? (entity.id === 'local' ? 'You' : undefined);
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
