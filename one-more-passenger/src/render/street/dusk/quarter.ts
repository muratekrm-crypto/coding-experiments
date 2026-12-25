import { Texture, type Container } from 'pixi.js';
import { InkBatch, PicAtlas, printShop, type Pic } from '../../ink.ts';
import { strips } from '../../../engine/strips.ts';
import { ranks } from './skyline.ts';
import { PLACES } from './places/index.ts';
import type { PlaceId } from './light.ts';
import { mix, PINK, WINE } from './colors.ts';
import { ell, PANE, paintPanes, Pen } from './pen.ts';
import type { Live, Place, Put } from './place.ts';

/** Pixels per unit: these houses are seen from far away. */
const SCALE = 0.62;
const WIDTH = 2048;
/** What is near is smaller than it was painted: it frames, and hides nobody. */
const NEAR = 0.52;
const SUNK = 26;
/** So much further right than the places say: beside the hand, under the belly. */
const BESIDE = 0.3;
const SHADE = mix(PINK, WINE, 0.55);
/** Two districts in sight on the road, and one that is being painted for the road after that. */
export const KEEP = 3;

export interface Mood {
  time: number;
  dt: number;
  wind: number;
  gone: number;
  poke: Live['poke'];
  memo: Record<string, number>;
  wash: NonNullable<InkBatch['wash']>;
}

/** One district on the stage: its sheet of pictures, and three batches that print from it. Built when it is wanted, thrown away soon after. */
export class Quarter {
  readonly place: Place;
  readonly texture: Texture;
  readonly pics: Readonly<Record<string, Pic>>;
  readonly row: InkBatch;
  readonly walk: InkBatch;
  readonly front: InkBatch;
  /** All of it is painted, and on the graphics card. */
  ready = false;
  /** Its own list; the shop only gets the turns. Whoever clears the shop's list (the dive does) costs time, not pictures. */
  private readonly jobs: (() => void)[];
  /** When it was last wanted. */
  used = 0;
  private readonly order: Float32Array;

  constructor(readonly id: PlaceId, detail: number, private readonly racks: { row: Container; lane: Container; front: Container }) {
    this.place = PLACES[id];
    const at = new PicAtlas<string>();
    for (const [name, a] of Object.entries(this.place.art)) {
      const steps = typeof a.draw === 'function' ? [a.draw] : a.draw;
      at.add(name, a.box, steps.map((d) => (p) => d(new Pen(p))));
    }
    paintPanes(at);
    const { made: canvas, jobs } = printShop.apart(() => at.print(Math.ceil((WIDTH * detail) / 64) * 64, SCALE * detail * (this.place.scale ?? 1)));
    this.pics = at.pics;
    this.texture = Texture.from(canvas, true);
    this.texture.source.autoGenerateMipmaps = true;
    this.jobs = [...jobs, ...strips(this.texture.source)];
    printShop.order(...this.jobs.map(() => () => this.step()));
    const batch = (label: string, boil: number): InkBatch => {
      const b = new InkBatch(this.texture.source, `${id} ${label}`);
      b.boil = boil;
      b.view.visible = false;
      return b;
    };
    this.row = batch('row', 0.35);
    this.walk = batch('walk', 0.6);
    this.front = batch('front', 0);
    racks.row.addChild(this.row.view);
    racks.lane.addChild(this.walk.view);
    racks.front.addChild(this.front.view);
    let n = 0;
    for (const p of this.place.row) n += this.place.art[p.pic]!.lights?.length ?? 0;
    this.order = ranks(n, id.length * 7 + 3);
  }
  private step(): void {
    this.jobs.shift()?.();
    this.ready = this.jobs.length === 0;
  }
  /** It is needed now. */
  finish(): void {
    while (!this.ready) this.step();
  }
  get megabytes(): number {
    return (this.texture.source.pixelWidth * this.texture.source.pixelHeight * 4 * 4) / 3 / 1048576;
  }
  hide(): void {
    this.row.view.visible = this.walk.view.visible = this.front.view.visible = false;
  }

  private live(b: InkBatch, x: number, y: number, m: Mood): Live {
    const { pics } = this;
    const put: Live['put'] = (pic, px, py, o) => {
      const p = pics[pic];
      if (!p) throw new Error(`${this.id}: no picture '${pic}'`);
      b.pic(p, { x: x + px, y: y + py, rot: o?.rot, sx: o?.sx, sy: o?.sy }, o?.alpha ?? 1);
    };
    return {
      b, pics, time: m.time, dt: m.dt, wind: m.wind, gone: m.gone, poke: m.poke, memo: m.memo,
      lit: (k) => m.gone < 1 && k >= m.gone,
      put,
      glow: (pic, px, py, o) => {
        const { wash } = b;
        b.wash = null;
        put(pic, px, py, o);
        b.wash = wash;
      },
      cord: (pts, w, color = 0) => b.ribbon(pts.map((v, i) => v + (i % 2 ? y : x)), w, color),
    };
  }
  private put(b: InkBatch, i: Put, x: number, y: number, time: number, from: number, to: number): boolean {
    const p = this.pics[i.pic];
    if (!p) throw new Error(`${this.id}: no picture '${i.pic}'`);
    const s = i.s ?? 1;
    const px = x + i.x;
    const reach = Math.max(-p.box[0], p.box[2]) * s;
    if (px + reach < from || px - reach > to) return false;
    const swell = i.bob ?? 0;
    const rot = (i.sway ?? 0) * Math.sin(time * 1.3 + i.x) + swell * 0.003 * Math.sin(time * 1.1 + i.x * 2);
    b.pic(p, { x: px, y: y + (i.y ?? 0) + swell * Math.sin(time * 1.5 + i.x), rot, sx: i.flip ? -s : s, sy: s });
    return true;
  }

  /** The houses, `x` = where the middle of the main one stands. Nothing beyond `from` .. `to`. */
  drawRow(x: number, y: number, m: Mood, pinX: number, from: number, to: number): void {
    const b = this.row;
    const { place, pics } = this;
    b.begin(pinX, 0);
    let k = 0;
    for (const over of [false, true]) {
      k = 0;
      for (const i of place.row) {
        const lights = place.art[i.pic]!.lights ?? [];
        const first = k;
        k += lights.length;
        if (!!i.over !== over) continue;
        b.wash = m.wash;
        if (!this.put(b, i, x, y, m.time, from, to)) continue;
        b.wash = null;
        const s = i.s ?? 1;
        const f = i.flip ? -s : s;
        const swell = i.bob ? i.bob * Math.sin(m.time * 1.5 + i.x) : 0;
        lights.forEach(([lx, ly, w, h, round], j) => {
          const left = this.order[first + j]! - m.gone;
          if (left <= 0) return;
          const kind = (first + j * 7 + ((j * j) >> 1)) % 9;
          const pic = round ? 'litround' : `lit${kind < 5 ? 0 : kind < 7 ? 2 : kind < 8 ? 1 : 3}`;
          // The old lamp in one of them has a loose contact.
          if (kind === 4 && Math.sin(m.time * 0.9 + first + j) > 0.985) return;
          b.pic(pics[pic]!, { x: x + i.x + (lx + w / 2) * f, y: y + (i.y ?? 0) + swell + (ly + h / 2) * s, sx: ((round ? w / 56 : (w - 6) / PANE.w)) * s, sy: ((round ? h / 56 : (h - 6) / PANE.h)) * s });
        });
      }
      if (!over && place.live) {
        b.wash = m.wash;
        place.live(this.live(b, x, y, m));
      }
    }
    b.end(m.time);
  }
  drawWalk(x: number, y: number, m: Mood, pinX: number, from: number, to: number): void {
    const b = this.walk;
    const { place } = this;
    b.begin(pinX, 0);
    b.wash = m.wash;
    const all = place.walk ?? [];
    // A shadow under each: a flat pool, for the ground has no more room for them.
    for (const i of all) {
      const r = place.art[i.pic]!.shade ?? 0;
      if (r) b.area(ell(x + i.x + 14, y + (i.y ?? 0) + 5, r, 13), SHADE);
    }
    for (const i of all) this.put(b, i, x, y, m.time, from, to);
    place.liveWalk?.(this.live(b, x, y, m));
    b.end(m.time);
  }
  /** `unit` = lane units for one unit of the window at rest: what is near is always as large as life. */
  drawFront(at: (x: number) => number, y: number, unit: number, m: Mood, from: number, to: number): void {
    const b = this.front;
    b.begin();
    b.wash = { ...m.wash, k: m.wash.k * 0.5 };
    for (const n of this.place.near ?? []) {
      const p = this.pics[n.pic]!;
      const s = (n.s ?? 1) * unit * NEAR;
      const x = at(n.x + BESIDE);
      if (x + p.box[2] * s < from || x + p.box[0] * s > to) continue;
      b.pic(p, { x, y: y + SUNK * unit, sx: n.flip ? -s : s, sy: s });
    }
    b.end(m.time);
  }

  destroy(): void {
    this.jobs.length = 0;
    for (const b of [this.row, this.walk, this.front]) b.destroy();
    this.texture.destroy(true);
  }
}
