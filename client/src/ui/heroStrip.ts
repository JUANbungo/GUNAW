// Animates a hero's 6-frame idle strip on a 160x144 canvas,
// pixel-perfect (no smoothing), ready to stand on a stone pedestal.

import { HERO_FEET_Y, HERO_FRAME_COUNT, HERO_FRAME_HEIGHT, HERO_FRAME_WIDTH } from './config';

const FRAME_DURATION_MS = 140;

interface OneShot {
  image: HTMLImageElement;
  frame: number;
  elapsed: number;
}

export class HeroStripAnimator {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private image: HTMLImageElement | null;
  private frame = 0;
  private elapsed = 0;
  private oneShot: OneShot | null = null;
  private rafId = 0;
  private lastTime = 0;
  private running = false;

  constructor(canvas: HTMLCanvasElement, image: HTMLImageElement | null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.image = image;
  }

  setImage(image: HTMLImageElement | null): void {
    this.image = image;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  // Plays a single animation once (e.g. attack on class select), then resumes idle.
  playOnce(image: HTMLImageElement | null): void {
    if (!image) return;
    this.oneShot = { image, frame: 0, elapsed: 0 };
  }

  private tick = (time: number): void => {
    if (!this.running) return;
    const delta = time - this.lastTime;
    this.lastTime = time;

    if (this.oneShot) {
      this.oneShot.elapsed += delta;
      if (this.oneShot.elapsed >= FRAME_DURATION_MS) {
        this.oneShot.elapsed = 0;
        this.oneShot.frame += 1;
        if (this.oneShot.frame >= HERO_FRAME_COUNT) this.oneShot = null;
      }
    } else {
      this.elapsed += delta;
      if (this.elapsed >= FRAME_DURATION_MS) {
        this.elapsed = 0;
        this.frame = (this.frame + 1) % HERO_FRAME_COUNT;
      }
    }

    const ctx = this.ctx;
    ctx.clearRect(0, 0, HERO_FRAME_WIDTH, HERO_FRAME_HEIGHT);

    const image = this.oneShot?.image ?? this.image;
    const frameIndex = this.oneShot?.frame ?? this.frame;
    if (image) {
      const frameWidth = image.naturalWidth / HERO_FRAME_COUNT;
      ctx.drawImage(
        image,
        frameIndex * frameWidth,
        0,
        frameWidth,
        image.naturalHeight,
        0,
        0,
        HERO_FRAME_WIDTH,
        HERO_FRAME_HEIGHT
      );
    }

    this.rafId = requestAnimationFrame(this.tick);
  };
}

// Converts the editable pedestal config into canvas CSS position.
// feetYPct marks the stage % where the feet baseline (Y=136 in the frame) must sit.
export function applyPedestalPosition(
  canvas: HTMLCanvasElement,
  pos: { xPct: number; feetYPct: number }
): void {
  canvas.style.left = `${pos.xPct}%`;
  canvas.style.top = `calc(${pos.feetYPct}% - var(--u) * ${HERO_FEET_Y})`;
}
