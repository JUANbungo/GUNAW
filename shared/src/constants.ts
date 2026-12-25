// Shared constants for GUNAW

import type { ZoneId, ClassId } from './types.js';

export const GAME_CONFIG = {
  TICK_RATE: 20, // 20 Hz server authority
  MAX_LEVEL: 60,
  JOB_ADVANCE_LEVELS: [25, 50] as const,
  SPRITE_WIDTH: 160,
  SPRITE_HEIGHT: 144,
  GROUND_Y: 136,
  FRAMES_PER_ANIMATION: 6,
  MAX_ENHANCEMENT: 12,
  EQUIPMENT_SLOTS: 11,
  ARTIFACT_SLOTS: 2,
} as const;

export const ZONES: Record<ZoneId, { name: string; isHub: boolean }> = {
  hub_lantern: { name: 'Sanctuary of the Last Lantern', isHub: true },
  zone_balang: { name: 'Balang Coast', isHub: false },
  zone_kabut: { name: 'Kabut Mistlands', isHub: false },
  zone_rakta: { name: 'Rakta Highlands', isHub: false },
  zone_suriyakan: { name: 'Suriyakan Waste', isHub: false },
  zone_abo: { name: 'Abo Depths', isHub: false },
};

export const CLASSES: Record<ClassId, { name: string; role: string }> = {
  penitente: { name: 'Penitente', role: 'Warrior' },
  ruesi: { name: 'Ruesi', role: 'Mage' },
  dhanur: { name: 'Dhanur', role: 'Archer' },
  bayang: { name: 'Bayang', role: 'Rogue' },
};

export const BOSS_SCHEDULES = {
  maranasura: '0 0 * * *', // hourly
  suriyakan: '0 6 * * *',  // 6 AM daily
  raktabahu: '0 12 * * *', // noon daily
  harimau_kelam: '0 18 * * *', // 6 PM daily
} as const;

export const ANIMATIONS = ['idle', 'walk', 'attack', 'get_hurt', 'death'] as const;
export type AnimationName = typeof ANIMATIONS[number];

export const STAT_NAMES = ['STR', 'AGI', 'SPI', 'RES'] as const;
