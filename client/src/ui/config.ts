// UI configuration — shared stage metrics and preload manifest.

export const STAGE_WIDTH = 1344;
export const STAGE_HEIGHT = 756;

export const BACKGROUNDS = {
  loading: '/assets/ui/backgrounds_pixel/loading_bg_fallback.png',
  menu: '/assets/ui/backgrounds_pixel/menu_bg_fallback.png',
} as const;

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

export const CLASS_PORTRAIT_PATHS: Record<string, string> = {
  penitente: '/assets/portraits/penitente.png',
  bayang: '/assets/portraits/bayang.png',
  dhanur: '/assets/portraits/dhanur.png',
  ruesi: '/assets/portraits/ruesi.png',
};

export const UI_IMAGE_PATHS: string[] = [
  ...Object.values(BACKGROUNDS),
  ...Object.values(CLASS_PORTRAIT_PATHS),
  '/assets/ui/banners/title_banner.png',
  '/assets/ui/panels/left_menu_panel.png',
  '/assets/ui/panels/modal_frame.png',
  '/assets/ui/panels/bottom_info_bar.png',
  '/assets/ui/loading_bar/loading_bar_frame.png',
  '/assets/ui/loading_bar/loading_bar_fill_amber.png',
  ...BUTTON_BASE_PATHS.flatMap((base) =>
    BTN_STATES.map((state) => `/assets/ui/buttons/${base}_${state}.png`)
  ),
];

// Sound effects: general events plus per-class attack/hurt/skill.
export const SFX_PATHS: Record<string, string> = {
  sfx_attack: '/assets/sfx/sfx_attack.wav',
  sfx_death: '/assets/sfx/sfx_death.wav',
  sfx_dodge: '/assets/sfx/sfx_dodge.wav',
  sfx_hurt: '/assets/sfx/sfx_hurt.wav',
  sfx_idle: '/assets/sfx/sfx_idle.wav',
  sfx_skill: '/assets/sfx/sfx_skill.wav',
  sfx_walk: '/assets/sfx/sfx_walk.wav',
  penitente_attack: '/assets/sfx/penitente_attack.wav',
  penitente_hurt: '/assets/sfx/penitente_hurt.wav',
  penitente_skill: '/assets/sfx/penitente_skill.wav',
  bayang_attack: '/assets/sfx/bayang_attack.wav',
  bayang_hurt: '/assets/sfx/bayang_hurt.wav',
  bayang_skill: '/assets/sfx/bayang_skill.wav',
  dhanur_attack: '/assets/sfx/dhanur_attack.wav',
  dhanur_hurt: '/assets/sfx/dhanur_hurt.wav',
  dhanur_skill: '/assets/sfx/dhanur_skill.wav',
  ruesi_attack: '/assets/sfx/ruesi_attack.wav',
  ruesi_hurt: '/assets/sfx/ruesi_hurt.wav',
  ruesi_skill: '/assets/sfx/ruesi_skill.wav',
};
