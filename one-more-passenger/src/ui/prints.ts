import { CanvasSource, type TextureSource } from 'pixi.js';
import { Painter, type Pic } from '../render/ink.ts';

export type PrintBox = readonly [number, number, number, number];

/** Sides of the sheet: as it starts, and as large as every graphics card takes it. */
const FIRST = 1024;
const MOST = 4096;
const GAP = 3;

/**
 * Signs that are painted when they are needed: texts, tags, bubbles. Each is painted once, whole, with the Painter, at the very
 * pixel size at which it is shown, so that small letters stay sharp; after that it is a picture like any other.
 *
 * When the sheet is full it is wiped, and what is still in use is painted again: whoever draws a frame must then draw it once more
 * (`draw` below does that). If one frame alone does not fit, as on a large screen with fine pixels, the sheet grows.
 */
export class Prints {
  readonly source: TextureSource;
  /** Uploads so far, and frames that had to be drawn twice. */
  uploads = 0;
  wipes = 0;
  /** Pixels along one side. */
  get size(): number {
    return this.side;
  }
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private side = FIRST;
  private readonly done = new Map<string, Pic>();
  private x = GAP;
  private y = GAP;
  private row = 0;
  private scale = 1;
  private dirty = false;
  private full = false;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = this.side;
    this.canvas = canvas;
    this.g = canvas.getContext('2d')!;
    this.source = new CanvasSource({ resource: canvas, scaleMode: 'linear', autoGenerateMipmaps: true });
  }

  /**
   * Pixels on the glass for each unit. When it changes everything is painted anew. `soon`: somebody may be pulling at the window, and a small
   * change can wait until that is over: `settle` sees to it.
   */
  sharpen(scale: number, soon = false): void {
    this.due = null;
    if (Math.abs(scale - this.scale) < 0.01) return;
    if (soon && this.done.size > 0 && Math.abs(Math.log(scale / this.scale)) < 0.14) {
      this.due = { scale, wait: 0.2 };
      return;
    }
    this.scale = scale;
    this.wipe();
  }
  settle(dt: number): void {
    if (this.due && (this.due.wait -= dt) <= 0) this.sharpen(this.due.scale);
  }
  private due: { scale: number; wait: number } | null = null;

  /** The picture of this name. `paint` runs only if it is not there yet. `zoom`: it will be shown this much larger. */
  get(key: string, box: PrintBox, paint: (p: Painter) => void, zoom = 1): Pic {
    const have = this.done.get(key);
    if (have) return have;
    const { side } = this;
    const k = Math.min(this.scale * zoom, (side - GAP * 2) / (box[2] - box[0]), side / 2 / (box[3] - box[1]));
    const w = Math.ceil((box[2] - box[0]) * k);
    const h = Math.ceil((box[3] - box[1]) * k);
    if (this.x + w + GAP > side) {
      this.x = GAP;
      this.y += this.row + GAP;
      this.row = 0;
    }
    if (this.y + h + GAP > side) {
      this.full = true;
      return { box, uv: [0, 0, 0, 0] };
    }
    const { g } = this;
    g.save();
    g.setTransform(k, 0, 0, k, this.x - box[0] * k, this.y - box[1] * k);
    g.beginPath();
    g.rect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    g.clip();
    paint(new Painter(g, k));
    g.restore();
    const pic: Pic = { box: [box[0], box[1], box[0] + w / k, box[1] + h / k], uv: [this.x / side, this.y / side, (this.x + w) / side, (this.y + h) / side] };
    this.done.set(key, pic);
    this.x += w + GAP;
    this.row = Math.max(this.row, h);
    this.dirty = true;
    return pic;
  }

  /** Runs `frame`, which draws everything there is to see and changes nothing else. Again if the sheet overflowed. */
  draw(frame: () => void): void {
    this.full = false;
    frame();
    for (let again = false; this.full; again = true) {
      if (again) {
        if (this.side >= MOST) break;
        this.grow();
      }
      this.wipe();
      this.wipes++;
      this.full = false;
      frame();
    }
    if (this.dirty) {
      this.source.update();
      this.uploads++;
      this.dirty = false;
    }
  }

  private grow(): void {
    this.side *= 2;
    this.canvas.width = this.canvas.height = this.side;
    this.source.resize(this.side, this.side, 1);
  }

  private wipe(): void {
    this.g.clearRect(0, 0, this.side, this.side);
    this.done.clear();
    this.x = this.y = GAP;
    this.row = 0;
    this.dirty = true;
  }

  destroy(): void {
    this.source.destroy();
  }
}

let probe: CanvasRenderingContext2D | null = null;
/** Width of a text in one of our fonts. */
export function widthOf(text: string, size: number, font = 'Tabela Text'): number {
  probe ??= document.createElement('canvas').getContext('2d')!;
  probe.font = `400 ${size}px "${font}"`;
  return probe.measureText(text).width;
}

/** Breaks a text into lines of at most `width`, as even as they get. */
export function wrap(text: string, width: number, size: number, font?: string): string[] {
  const words = text.split(' ');
  const fit = (w: number): string[] => {
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && widthOf(next, size, font) > w) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  const n = fit(width).length;
  let best = fit(width);
  for (let w = width - 12; w > width * 0.5; w -= 12) {
    const lines = fit(w);
    if (lines.length > n) break;
    best = lines;
  }
  return best;
}
