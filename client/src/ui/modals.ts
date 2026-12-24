// Options / Exit / Credits modals. Options persist to localStorage and apply immediately.

import { initButton } from './buttons';
import { saveSettings, type UserSettings } from './settings';

type ModalId = 'options' | 'exit' | 'credits';

interface ModalCallbacks {
  onExitConfirm: () => void;
  onMusicVolume: (volume: number) => void;
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

export class ModalManager {
  private settings: UserSettings;
  private callbacks: ModalCallbacks;
  private stage: HTMLElement;
  private crtOverlay: HTMLElement;

  constructor(settings: UserSettings, callbacks: ModalCallbacks) {
    this.settings = settings;
    this.callbacks = callbacks;
    this.stage = byId('stage');
    this.crtOverlay = byId('crt-overlay');

    this.wireOptions();
    this.wireButton('btn-options-confirm', 'btn_confirm', () => this.close('options'));
    this.wireButton('btn-exit-confirm', 'btn_confirm', () => this.callbacks.onExitConfirm());
    this.wireButton('btn-exit-cancel', 'btn_cancel', () => this.close('exit'));
    this.wireButton('btn-credits-confirm', 'btn_confirm', () => this.close('credits'));

    document.addEventListener('fullscreenchange', () => {
      this.settings.fullscreen = document.fullscreenElement === this.stage;
      saveSettings(this.settings);
      byId<HTMLInputElement>('opt-fullscreen').checked = this.settings.fullscreen;
    });

    this.applyCrtScanlines();
  }

  open(id: ModalId): void {
    if (id === 'options') this.syncOptionsForm();
    byId(`modal-${id}`).classList.remove('hidden');
  }

  close(id: ModalId): void {
    byId(`modal-${id}`).classList.add('hidden');
  }

  closeAll(): void {
    this.close('options');
    this.close('exit');
    this.close('credits');
  }

  private wireButton(imgId: string, base: string, onClick: () => void): void {
    const img = byId<HTMLImageElement>(imgId);
    initButton(img, `${import.meta.env.BASE_URL}assets/ui/buttons/${base}`);
    img.addEventListener('click', onClick);
  }

  private wireOptions(): void {
    const music = byId<HTMLInputElement>('opt-music');
    const sfx = byId<HTMLInputElement>('opt-sfx');
    const crt = byId<HTMLInputElement>('opt-crt');
    const fullscreen = byId<HTMLInputElement>('opt-fullscreen');

    music.addEventListener('input', () => {
      this.settings.musicVolume = Number(music.value) / 100;
      this.callbacks.onMusicVolume(this.settings.musicVolume);
      saveSettings(this.settings);
    });
    sfx.addEventListener('input', () => {
      this.settings.sfxVolume = Number(sfx.value) / 100;
      saveSettings(this.settings);
    });
    crt.addEventListener('change', () => {
      this.settings.crtScanlines = crt.checked;
      this.applyCrtScanlines();
      saveSettings(this.settings);
    });
    fullscreen.addEventListener('change', () => {
      if (fullscreen.checked) {
        this.stage.requestFullscreen?.().catch(() => {
          fullscreen.checked = false;
        });
      } else if (document.fullscreenElement) {
        void document.exitFullscreen();
      }
    });
  }

  private syncOptionsForm(): void {
    byId<HTMLInputElement>('opt-music').value = String(Math.round(this.settings.musicVolume * 100));
    byId<HTMLInputElement>('opt-sfx').value = String(Math.round(this.settings.sfxVolume * 100));
    byId<HTMLInputElement>('opt-crt').checked = this.settings.crtScanlines;
    byId<HTMLInputElement>('opt-fullscreen').checked = document.fullscreenElement === this.stage;
  }

  private applyCrtScanlines(): void {
    this.crtOverlay.classList.toggle('hidden', !this.settings.crtScanlines);
  }
}
