// Shared type definitions for GUNAW
// Used by both client and server

export type ClassId = 'penitente' | 'ruesi' | 'dhanur' | 'bayang';

export type StatType = 'STR' | 'AGI' | 'SPI' | 'RES';

export type ZoneId =
  | 'hub_lantern'
  | 'zone_balang'
  | 'zone_kabut'
  | 'zone_rakta'
  | 'zone_suriyakan'
  | 'zone_abo';

export type BossId =
  | 'maranasura'
  | 'suriyakan'
  | 'raktabahu'
  | 'harimau_kelam';

export type EquipmentSlot =
  | 'head' | 'chest' | 'legs' | 'hands' | 'feet'
  | 'main_hand' | 'off_hand' | 'ring_1' | 'ring_2'
  | 'artifact_1' | 'artifact_2';

export interface PlayerStats {
  STR: number;
  AGI: number;
  SPI: number;
  RES: number;
}

export interface Player {
  id: string;
  name: string;
  classId: ClassId;
  level: number;
  exp: number;
  stats: PlayerStats;
  freeStatPoints: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  zoneId: ZoneId;
  x: number;
  y: number;
  facing: 'left' | 'right';
  equipment: Record<EquipmentSlot, string | null>;
}

export interface Zone {
  id: ZoneId;
  name: string;
  isHub: boolean;
  spawnX: number;
  spawnY: number;
  bounds: { width: number; height: number };
}

export interface Boss {
  id: BossId;
  name: string;
  zoneId: ZoneId;
  level: number;
  maxHp: number;
  schedule: string; // cron expression
}

export interface ClassDef {
  id: ClassId;
  name: string;
  description: string;
  baseStats: PlayerStats;
  baseHp: number;
  baseMp: number;
  spritePath: string;
  projectile?: {
    path: string;
    width: number;
    height: number;
  };
}

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  levelReq: number;
  classReq: ClassId[];
  stats: Partial<PlayerStats>;
  enhancement: number; // 0 = unehanced, 1-12 = +1 to +12
}
