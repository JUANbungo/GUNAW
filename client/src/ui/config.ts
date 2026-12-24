// UI configuration — edit PEDESTAL_POSITIONS to fine-tune hero placement
// on the class-select background (percentages of the 1344x756 stage).

import type { ClassId } from '@gunaw/shared';

export const STAGE_WIDTH = 1344;
export const STAGE_HEIGHT = 756;

// Hero frame metrics: 160x144 px frames, feet baseline at Y = 136.
export const HERO_FRAME_WIDTH = 160;
export const HERO_FRAME_HEIGHT = 144;
export const HERO_FEET_Y = 136;
export const HERO_FRAME_COUNT = 6;

export const PEDESTAL_POSITIONS: Record<ClassId, { xPct: number; feetYPct: number; accent: string }> = {
  penitente: { xPct: 18.2, feetYPct: 61.8, accent: '#a855f7' }, // purple/crimson brazier
  ruesi: { xPct: 38.7, feetYPct: 61.8, accent: '#eab308' }, // gold brazier
  dhanur: { xPct: 61.3, feetYPct: 61.8, accent: '#dc2626' }, // red-white brazier
  bayang: { xPct: 81.1, feetYPct: 61.8, accent: '#10b981' }, // emerald brazier
};

export const CLASS_ORDER: ClassId[] = ['penitente', 'ruesi', 'dhanur', 'bayang'];

export const BACKGROUNDS = {
  loading: `${import.meta.env.BASE_URL}assets/ui/backgrounds_pixel/loading_bg_fallback.png`,
  menu: `${import.meta.env.BASE_URL}assets/ui/backgrounds_pixel/menu_bg_fallback.png`,
  classSelect: `${import.meta.env.BASE_URL}assets/ui/backgrounds_pixel/class_select_bg_fallback.png`,
} as const;

export const HERO_STRIPS: Record<ClassId, string> = {
  penitente: `${import.meta.env.BASE_URL}assets/sprites/classes/penitente.png`,
  ruesi: `${import.meta.env.BASE_URL}assets/sprites/classes/ruesi.png`,
  dhanur: `${import.meta.env.BASE_URL}assets/sprites/classes/dhanur.png`,
  bayang: `${import.meta.env.BASE_URL}assets/sprites/classes/bayang.png`,
};

export const HERO_ATTACK_STRIPS: Record<ClassId, string> = {
  penitente: `${import.meta.env.BASE_URL}assets/sprites/classes/penitente_attack.png`,
  ruesi: `${import.meta.env.BASE_URL}assets/sprites/classes/ruesi_attack.png`,
  dhanur: `${import.meta.env.BASE_URL}assets/sprites/classes/dhanur_attack.png`,
  bayang: `${import.meta.env.BASE_URL}assets/sprites/classes/bayang_attack.png`,
};

export const HERO_PORTRAITS: Record<ClassId, string> = {
  penitente: `${import.meta.env.BASE_URL}assets/ui/portraits/penitente.jpg`,
  ruesi: `${import.meta.env.BASE_URL}assets/ui/portraits/ruesi.jpg`,
  dhanur: `${import.meta.env.BASE_URL}assets/ui/portraits/dhanur.jpg`,
  bayang: `${import.meta.env.BASE_URL}assets/ui/portraits/bayang.jpg`,
};

const BTN_STATES = ['normal', 'hover', 'pressed'] as const;

const BUTTON_BASE_PATHS = [
  'btn_start',
  'btn_options',
  'btn_exit',
  'btn_credits',
  'btn_play',
  'btn_back',
  'btn_confirm',
  'btn_cancel',
] as const;

export const UI_IMAGE_PATHS: string[] = [
  ...Object.values(BACKGROUNDS),
  `${import.meta.env.BASE_URL}assets/ui/banners/title_banner.png`,
  `${import.meta.env.BASE_URL}assets/ui/banners/choose_class_banner.png`,
  `${import.meta.env.BASE_URL}assets/ui/panels/left_menu_panel.png`,
  `${import.meta.env.BASE_URL}assets/ui/panels/modal_frame.png`,
  `${import.meta.env.BASE_URL}assets/ui/panels/bottom_info_bar.png`,
  `${import.meta.env.BASE_URL}assets/ui/panels/nameplate_penitente.png`,
  `${import.meta.env.BASE_URL}assets/ui/panels/nameplate_ruesi.png`,
  `${import.meta.env.BASE_URL}assets/ui/panels/nameplate_dhanur.png`,
  `${import.meta.env.BASE_URL}assets/ui/panels/nameplate_bayang.png`,
  `${import.meta.env.BASE_URL}assets/ui/loading_bar/loading_bar_frame.png`,
  `${import.meta.env.BASE_URL}assets/ui/loading_bar/loading_bar_fill_amber.png`,
  ...BUTTON_BASE_PATHS.flatMap((base) =>
    BTN_STATES.map((state) => `${import.meta.env.BASE_URL}assets/ui/buttons/${base}_${state}.png`)
  ),
  ...Object.values(HERO_STRIPS),
  ...Object.values(HERO_ATTACK_STRIPS),
  ...Object.values(HERO_PORTRAITS),
];
