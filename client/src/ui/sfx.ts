import type { ClassId } from '@gunaw/shared';
import type { UserSettings } from './settings';

export type SfxName = 'attack' | 'death' | 'dodge' | 'hurt' | 'idle' | 'skill' | 'walk';
export type ClassSfxName = 'attack' | 'hurt' | 'skill';

let settings: UserSettings | null = null;
const cache = new Map<string, HTMLAudioElement>();

export function initSfx(userSettings: UserSettings): void {
  settings = userSettings;
}

export function playSfx(src: string): void {
  const volume = settings?.sfxVolume ?? 0.8;
  if (volume <= 0) return;
  let audio = cache.get(src);
  if (!audio) {
    audio = new Audio(src);
    cache.set(src, audio);
  }
  audio.currentTime = 0;
  audio.volume = volume;
  void audio.play().catch(() => undefined);
}

export function playGlobalSfx(name: SfxName): void {
  playSfx(`${import.meta.env.BASE_URL}assets/audio/sfx/sfx_${name}.wav`);
}

export function playClassSfx(classId: ClassId, name: ClassSfxName): void {
  playSfx(`${import.meta.env.BASE_URL}assets/audio/sfx/classes/${classId}_${name}.wav`);
}
