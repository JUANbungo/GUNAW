// Class select — heroes stand directly on their stone pedestals (no opaque cards).
// Placement is driven entirely by PEDESTAL_POSITIONS in ui/config.ts.

import { CLASSES, type ClassId } from '@gunaw/shared';
import { initButton } from './buttons';
import {
  CLASS_ORDER,
  HERO_STRIPS,
  PEDESTAL_POSITIONS,
} from './config';
import { applyPedestalPosition, HeroStripAnimator } from './heroStrip';
import type { Preloader } from './preloader';

interface ClassSelectHandlers {
  onBack: () => void;
  onPlay: (classId: ClassId) => void;
}

export class ClassSelectUI {
  private animators: HeroStripAnimator[] = [];
  private canvases = new Map<ClassId, HTMLCanvasElement>();
  private selected: ClassId | null = null;
  private hovered: ClassId | null = null;
  private playButton: HTMLImageElement;

  constructor(
    preloader: Preloader,
    private handlers: ClassSelectHandlers
  ) {
    for (const id of CLASS_ORDER) {
      const canvas = document.getElementById(`hero-${id}`) as HTMLCanvasElement | null;
      if (!canvas) continue;
      this.canvases.set(id, canvas);
      applyPedestalPosition(canvas, PEDESTAL_POSITIONS[id]);
      this.animators.push(new HeroStripAnimator(canvas, preloader.get(HERO_STRIPS[id])));

      canvas.addEventListener('click', () => this.select(id));
      canvas.addEventListener('mouseenter', () => {
        this.hovered = id;
        this.updateInfoBar();
      });
      canvas.addEventListener('mouseleave', () => {
        this.hovered = null;
        this.updateInfoBar();
      });
    }

    const back = document.getElementById('btn-back') as HTMLImageElement;
    initButton(back, '/assets/ui/buttons/btn_back');
    back.addEventListener('click', () => this.handlers.onBack());

    this.playButton = document.getElementById('btn-play') as HTMLImageElement;
    initButton(this.playButton, '/assets/ui/buttons/btn_play');
    this.playButton.addEventListener('click', () => {
      if (this.selected) this.handlers.onPlay(this.selected);
    });

    this.updateInfoBar();
  }

  enter(): void {
    this.selected = null;
    this.hovered = null;
    for (const animator of this.animators) animator.start();
    this.updateInfoBar();
  }

  exit(): void {
    for (const animator of this.animators) animator.stop();
  }

  private select(id: ClassId): void {
    this.selected = id;
    this.updateInfoBar();
  }

  private updateInfoBar(): void {
    const active = this.hovered ?? this.selected;
    const nameEl = document.getElementById('class-info-name')!;
    const roleEl = document.getElementById('class-info-role')!;
    const barEl = document.getElementById('class-info-bar')!;
    const nameplate = document.getElementById('class-nameplate') as HTMLImageElement;

    for (const [id, canvas] of this.canvases) {
      canvas.style.filter =
        id === this.selected
          ? `drop-shadow(0 0 calc(var(--u) * 12) ${PEDESTAL_POSITIONS[id].accent})`
          : 'none';
    }

    if (active) {
      nameEl.textContent = CLASSES[active].name.toUpperCase();
      roleEl.textContent = CLASSES[active].role;
      barEl.style.setProperty('--class-accent', PEDESTAL_POSITIONS[active].accent);
      nameplate.src = `/assets/ui/panels/nameplate_${active}.png`;
      nameplate.classList.remove('hidden');
    } else {
      nameEl.textContent = 'CHOOSE YOUR FATE';
      roleEl.textContent = '';
      barEl.style.setProperty('--class-accent', '#c0a060');
      nameplate.classList.add('hidden');
    }

    this.playButton.classList.toggle('disabled', !this.selected);
  }
}
