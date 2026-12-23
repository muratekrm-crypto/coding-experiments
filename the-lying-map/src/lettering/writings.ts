// Words are drawn once and kept: a map redraws sixty times a second, its names never change.
import { penOf, plainCanvas, type MakeCanvas, type Paints, type Pen2D, type Sheet2D } from '../ink/index.ts';
import { lay, type LayOptions } from './lay.ts';
import { set, type SetOptions } from './set.ts';
import type { Setting } from './setting.ts';
import { lookOf } from './styles.ts';

export type WritingOptions = SetOptions & Omit<LayOptions, 'x' | 'y' | 'upTo'>;

export interface Written {
  sheet: Sheet2D;
  /** where the sheet's corner lies, seen from the zero of the text */
  left: number;
  top: number;
  setting: Setting;
}

/** All sizes are pixels of the canvas: on a screen with two pixels to a point, ask for twice the size. */
export class Writings {
  readonly #paints: Paints;
  readonly #make: MakeCanvas;
  readonly #room: number;
  #used = 0;
  /** the least recently asked for comes first */
  #kept = new Map<string, Written>();

  /** `room` is how many pixels of finished words are kept before the oldest are thrown away. */
  constructor(paints: Paints, { make = plainCanvas, room = 16e6 }: { make?: MakeCanvas; room?: number } = {}) {
    this.#paints = paints;
    this.#make = make;
    this.#room = room;
  }

  get(text: string, o: WritingOptions): Written {
    const key = `${text}\n${JSON.stringify(o, (k, v: unknown) => (k === 'style' && typeof v === 'object' && v ? (v as { name: string }).name : v))}`;
    let w = this.#kept.get(key);
    if (w) this.#kept.delete(key);
    else {
      const setting = set(text, o);
      const { box } = setting;
      // A pencil's soft edge lies a little outside its line.
      const edge = 2 + Math.ceil(o.size * 0.03);
      const left = Math.floor(box.left) - edge;
      const top = Math.floor(box.top) - edge;
      const sheet = this.#make(Math.ceil(box.right) + edge - left, Math.ceil(box.bottom) + edge - top);
      lay(penOf(sheet), this.#paints, setting, { ...lookOf(o.style), ...o, x: -left, y: -top });
      w = { sheet, left, top, setting };
      this.#used += sheet.width * sheet.height;
    }
    this.#kept.set(key, w);
    for (const [old, { sheet }] of this.#kept) {
      if (this.#used <= this.#room || old === key) break;
      this.#kept.delete(old);
      this.#used -= sheet.width * sheet.height;
    }
    return w;
  }

  /** Puts a text on a canvas, its zero at (x, y). */
  draw(ctx: Pen2D, x: number, y: number, text: string, o: WritingOptions): Written {
    const w = this.get(text, o);
    ctx.drawImage(w.sheet, x + w.left, y + w.top);
    return w;
  }
}
