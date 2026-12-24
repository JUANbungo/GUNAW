// Game constants for the client
import { GAME_CONFIG } from '@gunaw/shared';

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// Asset paths — replace with your actual sprite/UI paths
export const ASSET_PATHS = {
  sprites: {
    classes: {
      penitente: {
        idle: `${import.meta.env.BASE_URL}assets/sprites/classes/penitente.png`,
        walk: `${import.meta.env.BASE_URL}assets/sprites/classes/penitente_walk.png`,
        attack: `${import.meta.env.BASE_URL}assets/sprites/classes/penitente_attack.png`,
        getHurt: `${import.meta.env.BASE_URL}assets/sprites/classes/penitente_get_hurt.png`,
      },
      ruesi: {
        idle: `${import.meta.env.BASE_URL}assets/sprites/classes/ruesi.png`,
        walk: `${import.meta.env.BASE_URL}assets/sprites/classes/ruesi_walk.png`,
        attack: `${import.meta.env.BASE_URL}assets/sprites/classes/ruesi_attack.png`,
        getHurt: `${import.meta.env.BASE_URL}assets/sprites/classes/ruesi_get_hurt.png`,
      },
      dhanur: {
        idle: `${import.meta.env.BASE_URL}assets/sprites/classes/dhanur.png`,
        walk: `${import.meta.env.BASE_URL}assets/sprites/classes/dhanur_walk.png`,
        attack: `${import.meta.env.BASE_URL}assets/sprites/classes/dhanur_attack.png`,
        getHurt: `${import.meta.env.BASE_URL}assets/sprites/classes/dhanur_get_hurt.png`,
      },
      bayang: {
        idle: `${import.meta.env.BASE_URL}assets/sprites/classes/bayang.png`,
        walk: `${import.meta.env.BASE_URL}assets/sprites/classes/bayang_walk.png`,
        attack: `${import.meta.env.BASE_URL}assets/sprites/classes/bayang_attack.png`,
        getHurt: `${import.meta.env.BASE_URL}assets/sprites/classes/bayang_get_hurt.png`,
      },
    },
    projectiles: {
      fireball: `${import.meta.env.BASE_URL}assets/sprites/projectiles/fireball.png`, // 64x48
      arrow: `${import.meta.env.BASE_URL}assets/sprites/projectiles/arrow.png`,       // 80x32
    },
    bosses: {
      maranasura: `${import.meta.env.BASE_URL}assets/sprites/bosses/maranasura.png`,
      suriyakan: `${import.meta.env.BASE_URL}assets/sprites/bosses/suriyakan.png`,
      raktabahu: `${import.meta.env.BASE_URL}assets/sprites/bosses/raktabahu.png`,
      harimau_kelam: `${import.meta.env.BASE_URL}assets/sprites/bosses/harimau_kelam.png`,
    },
  },
  bgm: {
    menu: `${import.meta.env.BASE_URL}assets/audio/bgm/menu.mp3`,
    sanctuary: `${import.meta.env.BASE_URL}assets/audio/bgm/sanctuary.mp3`,
  },
  screens: {
    inn: `${import.meta.env.BASE_URL}assets/ui/screens/inn_respawn_interior.jpg`,
    inventory: `${import.meta.env.BASE_URL}assets/ui/screens/inventory_ui.jpg`,
    character: `${import.meta.env.BASE_URL}assets/ui/screens/character_status_ui.jpg`,
    selectLevel: `${import.meta.env.BASE_URL}assets/ui/screens/select_level_inn_screen.jpg`,
  },
  tilesets: {
    base: `${import.meta.env.BASE_URL}assets/tilesets/zone_00_base_rpg_tileset.jpg`,
    wilds: `${import.meta.env.BASE_URL}assets/tilesets/zones_01_03_swamp_wasteland_cavern.jpg`,
    wastes: `${import.meta.env.BASE_URL}assets/tilesets/zones_04_06_snow_volcano_desert.jpg`,
    gothic: `${import.meta.env.BASE_URL}assets/tilesets/zones_07_09_cemetery_crypt_gothic.jpg`,
  },
} as const;

export { GAME_CONFIG };
