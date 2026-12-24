// Menu BGM with smooth fade in/out. Volume follows the options setting.
// Fade runs across the whole menu flow (main menu + class select) and
// fades out when the game starts.

// Load and play sound effects through Web Audio. Volume follows the
// options setting and is read live so slider changes apply immediately.
export class SfxPlayer {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, AudioBuffer>();

  constructor(private settings: { sfxVolume: number }) {}

  get loadedCount(): number {
    return this.buffers.size;
  }

  async load(paths: Record<string, string>): Promise<void> {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    await Promise.all(
      Object.entries(paths).map(async ([key, path]) => {
        try {
          const res = await fetch(path);
          const data = await res.arrayBuffer();
          const buffer = await this.ctx!.decodeAudioData(data);
          this.buffers.set(key, buffer);
        } catch {
          // Ignore missing or undecodable sounds.
        }
      })
    );
  }

  play(key: string, volume = 1): void {
    const buffer = this.buffers.get(key);
    if (!this.ctx || !buffer) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = this.settings.sfxVolume * volume;
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }
}

const FADE_DURATION_MS = 1200;
const FADE_TICK_MS = 50;

export class MusicPlayer {
  private audio: HTMLAudioElement;
  private targetVolume: number;
  private wantAudible = false;
  private fadeTimer: number | null = null;
  private fadeFrom = 0;
  private fadeStart = 0;

  constructor(src: string, volume: number) {
    this.audio = new Audio(src);
    this.audio.loop = true;
    this.audio.volume = 0;
    this.targetVolume = volume;
  }

  get isPaused(): boolean {
    return this.audio.paused;
  }

  setVolume(volume: number): void {
    this.targetVolume = volume;
    if (this.fadeTimer !== null) {
      this.fadeFrom = this.audio.volume;
      this.fadeStart = performance.now();
    } else if (this.wantAudible) {
      this.audio.volume = volume;
    }
  }

  fadeIn(): void {
    this.wantAudible = true;
    if (this.audio.paused) {
      this.audio.volume = 0;
      void this.audio.play().catch(() => {
        // Autoplay blocked until a user gesture; main.ts retries on pointerdown.
      });
    }
    this.startFade();
  }

  fadeOut(): void {
    this.wantAudible = false;
    this.startFade();
  }

  private startFade(): void {
    this.fadeFrom = this.audio.volume;
    this.fadeStart = performance.now();
    if (this.fadeTimer === null) {
      this.fadeTimer = window.setInterval(() => this.step(), FADE_TICK_MS);
    }
  }

  private step(): void {
    const target = this.wantAudible ? this.targetVolume : 0;
    const t = Math.min(1, (performance.now() - this.fadeStart) / FADE_DURATION_MS);
    this.audio.volume = Math.min(1, Math.max(0, this.fadeFrom + (target - this.fadeFrom) * t));
    if (t >= 1) {
      if (this.fadeTimer !== null) window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
      if (!this.wantAudible) this.audio.pause();
    }
  }
}
