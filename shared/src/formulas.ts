// Shared formulas for GUNAW
// STUBBED — full combat math to be implemented later

import type { PlayerStats, ClassId } from './types.js';
import { GAME_CONFIG } from './constants.js';

/** Experience needed to go from level `level` to `level + 1`. STUB. */
export function expToNextLevel(level: number): number {
  return level * 100;
}

/** Maximum HP for a given class and level. STUB. */
export function maxHp(classId: ClassId, level: number, stats: PlayerStats): number {
  return 100 + level * 10 + stats.STR * 2;
}

/** Maximum MP for a given class and level. STUB. */
export function maxMp(classId: ClassId, level: number, stats: PlayerStats): number {
  return 50 + level * 5 + stats.SPI * 3;
}

/** Physical attack power. STUB. */
export function attackPower(stats: PlayerStats, weaponAtk: number): number {
  return stats.STR + weaponAtk;
}

/** Magic attack power. STUB. */
export function magicPower(stats: PlayerStats, wandMatk: number): number {
  return stats.SPI + wandMatk;
}

/** Defense rating. STUB. */
export function defense(stats: PlayerStats, armorDef: number): number {
  return stats.RES + armorDef;
}

/** Hit chance percentage. STUB. */
export function hitChance(agi: number, targetAgi: number): number {
  return Math.min(95, 50 + (agi - targetAgi) * 0.5);
}

/** Critical hit chance percentage. STUB. */
export function critChance(agi: number): number {
  return Math.min(50, agi * 0.2);
}

/** Enhancement success rate for +N → +N+1. STUB. */
export function enhancementRate(currentEnhance: number): number {
  if (currentEnhance >= 9) return 10;
  if (currentEnhance >= 6) return 30;
  if (currentEnhance >= 3) return 60;
  return 100;
}

/** Stat points given per level up. STUB. */
export function statPointsPerLevel(): number {
  return 5;
}

/** Can advance job at this level? */
export function canAdvanceJob(level: number): boolean {
  return GAME_CONFIG.JOB_ADVANCE_LEVELS.includes(level as 25 | 50);
}
