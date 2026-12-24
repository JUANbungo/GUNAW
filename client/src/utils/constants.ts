// Game constants for the client
import { GAME_CONFIG } from '@gunaw/shared';

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// Asset paths — replace with your actual sprite/UI paths
export const ASSET_PATHS = {
  sprites: {
    classes: {
      penitente: {
        idle: '/assets/sprites/classes/penitente.png',
        walk: '/assets/sprites/classes/penitente_walk.png',
        attack: '/assets/sprites/classes/penitente_attack.png',
        getHurt: '/assets/sprites/classes/penitente_get_hurt.png',
      },
      ruesi: {
        idle: '/assets/sprites/classes/ruesi.png',
        walk: '/assets/sprites/classes/ruesi_walk.png',
        attack: '/assets/sprites/classes/ruesi_attack.png',
        getHurt: '/assets/sprites/classes/ruesi_get_hurt.png',
      },
      dhanur: {
        idle: '/assets/sprites/classes/dhanur.png',
        walk: '/assets/sprites/classes/dhanur_walk.png',
        attack: '/assets/sprites/classes/dhanur_attack.png',
        getHurt: '/assets/sprites/classes/dhanur_get_hurt.png',
      },
      bayang: {
        idle: '/assets/sprites/classes/bayang.png',
        walk: '/assets/sprites/classes/bayang_walk.png',
        attack: '/assets/sprites/classes/bayang_attack.png',
        getHurt: '/assets/sprites/classes/bayang_get_hurt.png',
      },
    },
    projectiles: {
      fireball: '/assets/sprites/projectiles/fireball.png', // 64x48
      arrow: '/assets/sprites/projectiles/arrow.png',       // 80x32
    },
    bosses: {
      maranasura: '/assets/sprites/bosses/maranasura.png',
      suriyakan: '/assets/sprites/bosses/suriyakan.png',
      raktabahu: '/assets/sprites/bosses/raktabahu.png',
      harimau_kelam: '/assets/sprites/bosses/harimau_kelam.png',
    },
  },
  bgm: {
    menu: '/assets/audio/bgm/menu.mp3',
    sanctuary: '/assets/audio/bgm/sanctuary.mp3',
  },
  screens: {
    inn: '/assets/ui/screens/inn_respawn_interior.jpg',
    inventory: '/assets/ui/screens/inventory_ui.jpg',
    character: '/assets/ui/screens/character_status_ui.jpg',
    selectLevel: '/assets/ui/screens/select_level_inn_screen.jpg',
  },
  tilesets: {
    base: '/assets/tilesets/zone_00_base_rpg_tileset.jpg',
    wilds: '/assets/tilesets/zones_01_03_swamp_wasteland_cavern.jpg',
    wastes: '/assets/tilesets/zones_04_06_snow_volcano_desert.jpg',
    gothic: '/assets/tilesets/zones_07_09_cemetery_crypt_gothic.jpg',
  },
} as const;

export { GAME_CONFIG };
