import { Sprite, Texture } from 'pixi.js';
import { noise1, sheet, type Painter } from '../render/ink.ts';
import { PAPER, TOMATO } from '../render/palette.ts';

/** Where the title stands on the screen, and how it leans. The first picture of the loading time has it in the same place. */
export const TITLE = { x: 330, y: 176, rot: -0.055 } as const;
const BOX = [-324, -112, 336, 124] as const;
const PIXELS = 1.5;
/** The dots that it falls apart into. */
const PITCH = 11;
const SECONDS = 0.62;

export function paintTitle(p: Painter): void {
  p.text('ONE MORE', 0, 0, 112, TOMATO, { shadow: 9, outline: 5, slip: 0.6 });
  p.text('PASSENGER', 4, 100, 94, PAPER, { shadow: 9, outline: 5, slip: 0.6 });
}

/** The name of the game, painted on the sky of the first street. When the first one is in, it falls apart into the dots of the print. */
export class Title {
  readonly view: Sprite;
  private readonly canvas: HTMLCanvasElement;
  private t = -1;
  private readonly dots: { x: number; y: number; at: number }[] = [];
  private age = 0;

  constructor() {
    const [x0, y0, x1, y1] = BOX;
    const { canvas, p } = sheet(x1 - x0, y1 - y0, PIXELS, -x0, -y0);
    paintTitle(p);
    this.canvas = canvas;
    this.view = new Sprite(Texture.from(canvas));
    this.view.label = 'title';
    this.view.anchor.set(-x0 / (x1 - x0), -y0 / (y1 - y0));
    this.view.setSize(x1 - x0, y1 - y0);
    this.scale = this.view.scale.x;
    // The screen of the print, seen from the door: it lets go there first.
    for (let i = -46; i < 46; i++) for (let j = -46; j < 46; j++) {
      const [c, s] = [Math.cos(0.42) * PITCH, Math.sin(0.42) * PITCH];
      const [x, y] = [i * c - j * s + (x0 + x1) / 2, i * s + j * c + (y0 + y1) / 2];
      if (x < x0 - PITCH || x > x1 + PITCH || y < y0 - PITCH || y > y1 + PITCH) continue;
      const far = Math.min(1, Math.hypot(x - x1, y - y1 * 1.4) / 720);
      this.dots.push({ x, y, at: 0.62 * far + 0.12 * (0.5 + 0.5 * noise1(i * 1.7 + j * 3.1, 5)) });
    }
  }
  private readonly scale: number;

  get gone(): boolean {
    return this.t >= SECONDS;
  }

  leave(): void {
    if (this.t < 0) this.t = 0;
  }

  /** `x, y`, `size`: its place in the room it hangs in. */
  update(dt: number, x: number, y: number, size: number): void {
    const { view } = this;
    this.age += dt;
    const u = this.t < 0 ? 0 : this.t / SECONDS;
    // Wet paint moves a little; then the blow of the door goes through it.
    const hop = u > 0 ? Math.sin(Math.min(1, u * 3) * Math.PI) : 0;
    view.position.set(x - 16 * hop * size, y - 8 * hop * size);
    view.rotation = TITLE.rot - 0.03 * hop;
    view.scale.set(this.scale * size * (1 + 0.004 * Math.sin(this.age * 1.6) + 0.05 * hop));
    if (this.t < 0 || this.gone) return;
    this.t += dt;
    const g = this.canvas.getContext('2d')!;
    g.save();
    g.setTransform(PIXELS, 0, 0, PIXELS, -BOX[0] * PIXELS, -BOX[1] * PIXELS);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    for (const d of this.dots) {
      const k = (this.t / SECONDS - d.at) / 0.26;
      if (k <= 0) continue;
      const r = PITCH * 0.78 * Math.min(1, k);
      g.moveTo(d.x + r, d.y);
      g.arc(d.x, d.y, r, 0, Math.PI * 2);
    }
    g.fill();
    g.restore();
    view.texture.source.update();
    if (this.gone) view.visible = false;
  }

  destroy(): void {
    this.view.destroy({ texture: true, textureSource: true });
  }
}
