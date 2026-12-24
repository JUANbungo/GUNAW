// Monster definitions and wave spawns for the game world.
// Sprites: 6-frame strips, 160x144 frames, native facing LEFT
// (right-facing is a horizontal mirror at render time).

export type MonsterAnimation = 'idle' | 'walk' | 'attack' | 'get_hurt' | 'death';

export const MONSTER_TYPES = [
  { id: 'ash_creeper', name: 'Ash Creeper' },
  { id: 'venom_viper', name: 'Venom Viper' },
  { id: 'drowned_bell_acolyte', name: 'Drowned Bell Acolyte' },
  { id: 'ashen_halberdier', name: 'Ashen Halberdier' },
  { id: 'cinder_gargoyle', name: 'Cinder Gargoyle' },
] as const;

export type MonsterId = (typeof MONSTER_TYPES)[number]['id'];

export interface MonsterSpawn {
  type: MonsterId;
  x: number;
  y: number;
  patrol: { minX: number; maxX: number };
  speed: number;
  dir: 1 | -1;
}

const ROW_Y = [500, 550, 600];

// Deterministic wave layout: more monsters each wave, capped at 24.
export function getWaveSpawns(wave: number): MonsterSpawn[] {
  const count = Math.min(6 + wave * 2, 24);
  const cols = Math.ceil(count / ROW_Y.length);
  const spacing = Math.min(130, 1000 / cols);
  const spawns: MonsterSpawn[] = [];
  for (let i = 0; i < count; i++) {
    const row = i % ROW_Y.length;
    const col = Math.floor(i / ROW_Y.length);
    const x = 160 + col * spacing + row * 40;
    const radius = 30 + ((i * 7 + wave * 13) % 25);
    spawns.push({
      type: MONSTER_TYPES[(i + wave) % MONSTER_TYPES.length].id,
      x,
      y: ROW_Y[row],
      patrol: {
        minX: Math.max(90, x - radius),
        maxX: Math.min(1190, x + radius),
      },
      speed: 18 + ((i * 5 + wave * 7) % 15),
      dir: (i + wave) % 2 === 0 ? 1 : -1,
    });
  }
  return spawns;
}

function suffix(anim: MonsterAnimation): string {
  return anim === 'idle' ? '' : `_${anim}`;
}

export function monsterAssetKey(id: string, anim: MonsterAnimation): string {
  return `monster_${id}${suffix(anim)}`;
}

export function monsterAssetPath(id: string, anim: MonsterAnimation): string {
  return `/assets/sprites/monsters/${id}${suffix(anim)}.png`;
}
