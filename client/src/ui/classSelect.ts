// Class select — heroes stand directly on their stone pedestals (no opaque cards).
// Placement is driven entirely by PEDESTAL_POSITIONS in ui/config.ts.

import { CLASSES, type ClassId } from '@gunaw/shared';
import { initButton } from './buttons';
import {
  CLASS_ORDER,
  HERO_ATTACK_STRIPS,
  HERO_PORTRAITS,
  HERO_STRIPS,
  PEDESTAL_POSITIONS,
} from './config';
import { applyPedestalPosition, HeroStripAnimator } from './heroStrip';
import type { Preloader } from './preloader';
import { playClassSfx } from './sfx';

interface ClassSelectHandlers {
  onBack: () => void;
  onPlay: (classId: ClassId) => void;
}

export class ClassSelectUI {
  private animators = new Map<ClassId, HeroStripAnimator>();
  private canvases = new Map<ClassId, HTMLCanvasElement>();
  private selected: ClassId | null = null;
  private hovered: ClassId | null = null;
  private playButton: HTMLImageElement;
  private portrait: HTMLImageElement;

  constructor(
    private preloader: Preloader,
    private handlers: ClassSelectHandlers
  ) {
    for (const id of CLASS_ORDER) {
      const canvas = document.getElementById(`hero-${id}`) as HTMLCanvasElement | null;
      if (!canvas) continue;
      this.canvases.set(id, canvas);
      applyPedestalPosition(canvas, PEDESTAL_POSITIONS[id]);
      // Images are assigned in enter(), after the preloader has finished.
      this.animators.set(id, new HeroStripAnimator(canvas, null));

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
    initButton(back, `${import.meta.env.BASE_URL}assets/ui/buttons/btn_back`);
    back.addEventListener('click', () => this.handlers.onBack());

    this.playButton = document.getElementById('btn-play') as HTMLImageElement;
    initButton(this.playButton, `${import.meta.env.BASE_URL}assets/ui/buttons/btn_play`);
    this.playButton.addEventListener('click', () => {
      if (this.selected) this.handlers.onPlay(this.selected);
    });

    this.portrait = document.getElementById('class-portrait') as HTMLImageElement;

    this.updateInfoBar();
  }

  enter(): void {
    this.selected = null;
    this.hovered = null;
    for (const [id, animator] of this.animators) {
      animator.setImage(this.preloader.get(HERO_STRIPS[id]));
      animator.start();
    }
    this.updateInfoBar();
  }

  exit(): void {
    for (const animator of this.animators.values()) animator.stop();
  }

  private select(id: ClassId): void {
    this.selected = id;
    // Clicking a hero plays its attack animation once, then back to idle.
    this.animators.get(id)?.playOnce(this.preloader.get(HERO_ATTACK_STRIPS[id]));
    playClassSfx(id, 'attack');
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
      nameplate.src = `${import.meta.env.BASE_URL}assets/ui/panels/nameplate_${active}.png`;
      nameplate.classList.remove('hidden');
      this.portrait.src = HERO_PORTRAITS[active];
      this.portrait.classList.remove('hidden');
    } else {
      nameEl.textContent = 'CHOOSE YOUR FATE';
      roleEl.textContent = '';
      barEl.style.setProperty('--class-accent', '#c0a060');
      nameplate.classList.add('hidden');
      this.portrait.classList.add('hidden');
    }

    this.playButton.classList.toggle('disabled', !this.selected);
  }
}
