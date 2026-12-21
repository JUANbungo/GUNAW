// Base scene class — all game scenes extend this.

export interface Scene {
  enter?(params?: Record<string, unknown>): void;
  exit?(): void;
  update?(deltaTime: number): void;
  render(ctx: CanvasRenderingContext2D): void;
  handleClick?(x: number, y: number): void;
  handleMouseMove?(x: number, y: number): void;
  handleKeyDown?(key: string): void;
  handleKeyUp?(key: string): void;
}

export abstract class BaseScene implements Scene {
  protected ctx: CanvasRenderingContext2D;
  protected width: number;
  protected height: number;

  constructor(ctx: CanvasRenderingContext2D, width: number, height: number) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
  }

  enter?(params?: Record<string, unknown>): void;
  exit?(): void;
  update?(deltaTime: number): void;
  abstract render(ctx: CanvasRenderingContext2D): void;
  handleClick?(x: number, y: number): void;
  handleMouseMove?(x: number, y: number): void;
  handleKeyDown?(key: string): void;
  handleKeyUp?(key: string): void;

  protected drawText(
    text: string,
    x: number,
    y: number,
    options: {
      font?: string;
      color?: string;
      align?: CanvasTextAlign;
      baseline?: CanvasTextBaseline;
    } = {}
  ): void {
    this.ctx.font = options.font ?? '20px "Times New Roman", serif';
    this.ctx.fillStyle = options.color ?? '#c0a060';
    this.ctx.textAlign = options.align ?? 'left';
    this.ctx.textBaseline = options.baseline ?? 'alphabetic';
    this.ctx.fillText(text, x, y);
  }

  protected drawPanel(x: number, y: number, w: number, h: number): void {
    // Dark gothic panel with gold border
    this.ctx.fillStyle = 'rgba(10, 10, 15, 0.92)';
    this.ctx.fillRect(x, y, w, h);
    this.ctx.strokeStyle = '#c0a060';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(x, y, w, h);
    this.ctx.strokeStyle = '#3a2a1a';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  }
}
