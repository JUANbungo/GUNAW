// Monster definitions and horde spawns for the game world.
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

// Hordes are laid out in 3 depth rows; positions are deterministic so the
// map looks the same on every load.
const HORDE_ROWS = [
  { y: 500, count: 8, offsetX: 0 },
  { y: 550, count: 8, offsetX: 45 },
  { y: 600, count: 8, offsetX: 90 },
];

const HORDE_SPACING = 130;
const HORDE_START_X = 140;

export const MONSTER_SPAWNS: MonsterSpawn[] = HORDE_ROWS.flatMap((row, rowIndex) =>
  Array.from({ length: row.count }, (_, i) => {
    const type = MONSTER_TYPES[(i + rowIndex * 2) % MONSTER_TYPES.length];
    const x = HORDE_START_X + i * HORDE_SPACING + row.offsetX;
    const radius = 35 + ((i * 7 + rowIndex * 13) % 30);
    return {
      type: type.id,
      x,
      y: row.y,
      patrol: {
        minX: Math.max(90, x - radius),
        maxX: Math.min(1190, x + radius),
      },
      speed: 18 + ((i * 5 + rowIndex * 7) % 15),
      dir: (i + rowIndex) % 2 === 0 ? 1 : -1,
    };
  })
);

function suffix(anim: MonsterAnimation): string {
  return anim === 'idle' ? '' : `_${anim}`;
}

export function monsterAssetKey(id: string, anim: MonsterAnimation): string {
  return `monster_${id}${suffix(anim)}`;
}

export function monsterAssetPath(id: string, anim: MonsterAnimation): string {
  return `/assets/sprites/monsters/${id}${suffix(anim)}.png`;
}
