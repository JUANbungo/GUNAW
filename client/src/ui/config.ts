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

export const UI_IMAGE_PATHS: string[] = [
  ...Object.values(BACKGROUNDS),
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
