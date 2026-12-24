// Monster definitions for the game world. Sprites: 6-frame strips, 160x144 frames,
// native facing LEFT (right-facing is a horizontal mirror at render time).

export type MonsterAnimation = 'idle' | 'walk' | 'attack' | 'get_hurt' | 'death';

export interface MonsterDef {
  id: string;
  name: string;
  x: number;
  patrol: { minX: number; maxX: number };
}

export const MONSTERS: MonsterDef[] = [
  { id: 'ash_creeper', name: 'Ash Creeper', x: 250, patrol: { minX: 180, maxX: 380 } },
  { id: 'venom_viper', name: 'Venom Viper', x: 450, patrol: { minX: 380, maxX: 540 } },
  { id: 'drowned_bell_acolyte', name: 'Drowned Bell Acolyte', x: 850, patrol: { minX: 760, maxX: 940 } },
  { id: 'ashen_halberdier', name: 'Ashen Halberdier', x: 1040, patrol: { minX: 960, maxX: 1120 } },
  { id: 'cinder_gargoyle', name: 'Cinder Gargoyle', x: 1120, patrol: { minX: 1040, maxX: 1180 } },
];

function suffix(anim: MonsterAnimation): string {
  return anim === 'idle' ? '' : `_${anim}`;
}

export function monsterAssetKey(id: string, anim: MonsterAnimation): string {
  return `monster_${id}${suffix(anim)}`;
}

export function monsterAssetPath(id: string, anim: MonsterAnimation): string {
  return `${import.meta.env.BASE_URL}assets/sprites/monsters/${id}${suffix(anim)}.png`;
}
