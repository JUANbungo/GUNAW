// Subtle drifting ember particles over the main menu scene.
// Internal resolution is the 1344x756 design stage; CSS stretches it.

import { STAGE_HEIGHT, STAGE_WIDTH } from './config';

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  hue: number;
}

const EMBER_COUNT = 36;

export class EmberField {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private embers: Ember[] = [];
  private rafId = 0;
  private lastTime = 0;
  private running = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    for (let i = 0; i < EMBER_COUNT; i++) {
      this.embers.push(this.spawn(true));
    }
  }

  private spawn(anywhere: boolean): Ember {
    return {
      x: Math.random() * STAGE_WIDTH,
      y: anywhere ? Math.random() * STAGE_HEIGHT : STAGE_HEIGHT + 10,
      vx: (Math.random() - 0.5) * 12,
      vy: -(14 + Math.random() * 26),
      radius: 1 + Math.random() * 2,
      phase: Math.random() * Math.PI * 2,
      hue: 28 + Math.random() * 22,
    };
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
    this.ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  }

  private tick = (time: number): void => {
    if (!this.running) return;
    const delta = Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      e.phase += delta * 2;
      e.x += (e.vx + Math.sin(e.phase) * 8) * delta;
      e.y += e.vy * delta;

      if (e.y < -10 || e.x < -10 || e.x > STAGE_WIDTH + 10) {
        this.embers[i] = this.spawn(false);
        continue;
      }

      const flicker = 0.35 + 0.65 * Math.abs(Math.sin(e.phase * 1.7));
      const alpha = flicker * 0.55;
      ctx.beginPath();
      ctx.fillStyle = `hsla(${e.hue}, 95%, 60%, ${alpha})`;
      ctx.shadowColor = `hsla(${e.hue}, 95%, 55%, ${alpha})`;
      ctx.shadowBlur = 6;
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    this.rafId = requestAnimationFrame(this.tick);
  };
}
