// Class select scene — choose between Penitente, Ruesi, Dhanur, Bayang

import { BaseScene } from '../core/BaseScene';
import type { Game } from '../core/Game';
import { ASSET_PATHS } from '../utils/constants';
import type { ClassId } from '@gunaw/shared';

interface ClassCard {
  id: ClassId;
  name: string;
  role: string;
  description: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hovered: boolean;
}

const CLASS_INFO: Record<ClassId, { name: string; role: string; desc: string }> = {
  penitente: {
    name: 'Penitente',
    role: 'Warrior',
    desc: 'Devout melee fighter.\nHigh STR & RES.',
  },
  ruesi: {
    name: 'Ruesi',
    role: 'Mage',
    desc: 'Fireball caster.\nHigh SPI & MP.',
  },
  dhanur: {
    name: 'Dhanur',
    role: 'Archer',
    desc: 'Ranged arrow shooter.\nHigh AGI.',
  },
  bayang: {
    name: 'Bayang',
    role: 'Rogue',
    desc: 'Stealthy dagger user.\nVery high AGI.',
  },
};

export class ClassSelectScene extends BaseScene {
  private game: Game;
  private cards: ClassCard[] = [];
  private selected: ClassId | null = null;

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number, game: Game) {
    super(ctx, w, h);
    this.game = game;
  }

  enter() {
    this.selected = null;
    const cardWidth = 260;
    const cardHeight = 380;
    const gap = 30;
    const totalWidth = cardWidth * 4 + gap * 3;
    const startX = (this.width - totalWidth) / 2;
    const startY = 180;

    const ids: ClassId[] = ['penitente', 'ruesi', 'dhanur', 'bayang'];
    this.cards = ids.map((id, i) => ({
      id,
      name: CLASS_INFO[id].name,
      role: CLASS_INFO[id].role,
      description: CLASS_INFO[id].desc,
      x: startX + i * (cardWidth + gap),
      y: startY,
      width: cardWidth,
      height: cardHeight,
      hovered: false,
    }));
  }

  handleMouseMove(x: number, y: number) {
    for (const card of this.cards) {
      card.hovered =
        x >= card.x && x <= card.x + card.width &&
        y >= card.y && y <= card.y + card.height;
    }
  }

  handleClick(x: number, y: number) {
    for (const card of this.cards) {
      if (
        x >= card.x && x <= card.x + card.width &&
        y >= card.y && y <= card.y + card.height
      ) {
        this.selected = card.id;
        return;
      }
    }

    // Confirm button
    const confirmBtn = { x: this.width / 2 - 100, y: 620, width: 200, height: 50 };
    if (
      this.selected &&
      x >= confirmBtn.x && x <= confirmBtn.x + confirmBtn.width &&
      y >= confirmBtn.y && y <= confirmBtn.y + confirmBtn.height
    ) {
      this.game.switchTo('gameworld', { classId: this.selected });
    }

    // Back button
    const backBtn = { x: 40, y: 40, width: 100, height: 40 };
    if (x >= backBtn.x && x <= backBtn.x + backBtn.width && y >= backBtn.y && y <= backBtn.y + backBtn.height) {
      this.game.switchTo('mainmenu');
    }
  }

  render(ctx: CanvasRenderingContext2D) {
    // Background
    ctx.fillStyle = '#0a0a0f';
    ctx.fillRect(0, 0, this.width, this.height);

    // Title
    this.drawText('CHOOSE YOUR FATE', this.width / 2, 100, {
      font: 'bold 48px "Times New Roman", serif',
      color: '#8b0000',
      align: 'center',
    });

    // Back button
    ctx.strokeStyle = '#c0a060';
    ctx.lineWidth = 1;
    ctx.strokeRect(40, 40, 100, 40);
    this.drawText('← BACK', 90, 65, { font: '16px monospace', color: '#c0a060', align: 'center' });

    // Class cards
    for (const card of this.cards) {
      const isSelected = this.selected === card.id;

      // Card background
      ctx.fillStyle = isSelected ? '#2a1a1a' : card.hovered ? '#1a1a2a' : '#0f0f1a';
      ctx.fillRect(card.x, card.y, card.width, card.height);

      // Border
      ctx.strokeStyle = isSelected ? '#ffd700' : card.hovered ? '#c0a060' : '#3a3a5a';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.strokeRect(card.x, card.y, card.width, card.height);

      // Sprite placeholder area
      const spriteImg = this.game.assetLoader.get(`class_${card.id}`);
      const spriteX = card.x + (card.width - 160) / 2;
      const spriteY = card.y + 30;
      if (spriteImg) {
        ctx.drawImage(spriteImg, spriteX, spriteY, 160, 144);
      }

      // Class name
      this.drawText(card.name, card.x + card.width / 2, card.y + 220, {
        font: 'bold 28px "Times New Roman", serif',
        color: isSelected ? '#ffd700' : '#c0a060',
        align: 'center',
      });

      // Role
      this.drawText(card.role, card.x + card.width / 2, card.y + 250, {
        font: '18px "Times New Roman", serif',
        color: '#888',
        align: 'center',
      });

      // Description
      const lines = card.description.split('\n');
      lines.forEach((line, i) => {
        this.drawText(line, card.x + card.width / 2, card.y + 290 + i * 24, {
          font: '14px monospace',
          color: '#666',
          align: 'center',
        });
      });
    }

    // Confirm button
    if (this.selected) {
      const btnX = this.width / 2 - 100;
      const btnY = 620;
      ctx.fillStyle = '#3a1a1a';
      ctx.fillRect(btnX, btnY, 200, 50);
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 2;
      ctx.strokeRect(btnX, btnY, 200, 50);
      this.drawText('ENTER THE ECLIPSE', btnX + 100, btnY + 32, {
        font: 'bold 18px "Times New Roman", serif',
        color: '#ffd700',
        align: 'center',
      });
    }
  }
}
