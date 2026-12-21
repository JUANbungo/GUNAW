// Main menu scene — Warcraft-style left-side buttons: START / OPTIONS / EXIT / CREDITS

import { BaseScene } from '../core/BaseScene';
import type { Game } from '../core/Game';

interface MenuButton {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  action: () => void;
  hovered: boolean;
}

export class MainMenuScene extends BaseScene {
  private game: Game;
  private buttons: MenuButton[] = [];

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number, game: Game) {
    super(ctx, w, h);
    this.game = game;
  }

  enter() {
    const btnWidth = 280;
    const btnHeight = 56;
    const startX = 60;
    const startY = 280;
    const gap = 20;

    this.buttons = [
      {
        label: 'START GAME',
        x: startX, y: startY,
        width: btnWidth, height: btnHeight,
        action: () => this.game.switchTo('classselect'),
        hovered: false,
      },
      {
        label: 'OPTIONS',
        x: startX, y: startY + btnHeight + gap,
        width: btnWidth, height: btnHeight,
        action: () => { /* TODO: options panel */ },
        hovered: false,
      },
      {
        label: 'CREDITS',
        x: startX, y: startY + (btnHeight + gap) * 2,
        width: btnWidth, height: btnHeight,
        action: () => { /* TODO: credits panel */ },
        hovered: false,
      },
      {
        label: 'EXIT',
        x: startX, y: startY + (btnHeight + gap) * 3,
        width: btnWidth, height: btnHeight,
        action: () => { window.close(); },
        hovered: false,
      },
    ];
  }

  handleMouseMove(x: number, y: number) {
    for (const btn of this.buttons) {
      btn.hovered =
        x >= btn.x && x <= btn.x + btn.width &&
        y >= btn.y && y <= btn.y + btn.height;
    }
  }

  handleClick(x: number, y: number) {
    for (const btn of this.buttons) {
      if (
        x >= btn.x && x <= btn.x + btn.width &&
        y >= btn.y && y <= btn.y + btn.height
      ) {
        btn.action();
        return;
      }
    }
  }

  render(ctx: CanvasRenderingContext2D) {
    // Background — dark gothic gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, '#1a0a0a');
    gradient.addColorStop(0.5, '#0a0a0f');
    gradient.addColorStop(1, '#1a0a0a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, this.width, this.height);

    // Title
    this.drawText('G U N A W', this.width / 2 + 100, 160, {
      font: 'bold 72px "Times New Roman", serif',
      color: '#8b0000',
      align: 'center',
    });
    this.drawText('~ The Eclipse of Ash ~', this.width / 2 + 100, 210, {
      font: 'italic 28px "Times New Roman", serif',
      color: '#c0a060',
      align: 'center',
    });

    // Buttons — Warcraft-style
    for (const btn of this.buttons) {
      // Button background
      ctx.fillStyle = btn.hovered ? '#3a1a1a' : '#1a0a0a';
      ctx.fillRect(btn.x, btn.y, btn.width, btn.height);

      // Border
      ctx.strokeStyle = btn.hovered ? '#ffd700' : '#c0a060';
      ctx.lineWidth = btn.hovered ? 3 : 2;
      ctx.strokeRect(btn.x, btn.y, btn.width, btn.height);

      // Inner border
      ctx.strokeStyle = '#3a2a1a';
      ctx.lineWidth = 1;
      ctx.strokeRect(btn.x + 4, btn.y + 4, btn.width - 8, btn.height - 8);

      // Label
      this.drawText(btn.label, btn.x + btn.width / 2, btn.y + btn.height / 2 + 8, {
        font: 'bold 22px "Times New Roman", serif',
        color: btn.hovered ? '#ffd700' : '#c0a060',
        align: 'center',
      });
    }

    // Footer
    this.drawText('Created by Juan Bungo', this.width - 20, this.height - 20, {
      font: '14px "Times New Roman", serif',
      color: '#555',
      align: 'right',
    });
  }
}
