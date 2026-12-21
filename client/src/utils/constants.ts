// Game constants for the client
import { GAME_CONFIG } from '@gunaw/shared';

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// Asset paths — replace with your actual sprite/UI paths
export const ASSET_PATHS = {
  sprites: {
    classes: {
      penitente: '/assets/sprites/classes/penitente.png',
      ruesi: '/assets/sprites/classes/ruesi.png',
      dhanur: '/assets/sprites/classes/dhanur.png',
      bayang: '/assets/sprites/classes/bayang.png',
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
  ui: {
    buttonNormal: '/assets/ui/button_normal.png',
    buttonHover: '/assets/ui/button_hover.png',
    buttonDown: '/assets/ui/button_down.png',
    panel: '/assets/ui/panel.png',
    cursor: '/assets/ui/cursor.png',
  },
  bgm: {
    menu: '/assets/audio/bgm/menu.mp3',
    sanctuary: '/assets/audio/bgm/sanctuary.mp3',
  },
} as const;

export { GAME_CONFIG };
