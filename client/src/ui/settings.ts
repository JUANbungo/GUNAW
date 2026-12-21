// User options, persisted in localStorage.

export interface UserSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  crtScanlines: boolean;
  fullscreen: boolean;
}

const STORAGE_KEY = 'tides-of-iron-settings';

const DEFAULTS: UserSettings = {
  musicVolume: 0.6,
  sfxVolume: 0.8,
  crtScanlines: false,
  fullscreen: false,
};

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<UserSettings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: UserSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
