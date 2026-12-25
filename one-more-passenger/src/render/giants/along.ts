import { Container, Texture } from 'pixi.js';
import type { RuleId } from '../../core/acts/cityrules.ts';
import { approach } from '../../engine/spring.ts';
import { strips } from '../../engine/strips.ts';
import { arc, curve, ell, InkBatch, type Painter, type Pic, PicAtlas, poly, printShop, rrect } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import type { GiantPose } from './types.ts';
import type { GiantView } from './view.ts';

/** Each of them sits so far from the face to the door, 0..1: together they still leave each other room. */
const SEATS: Partial<Record<RuleId, number>> = { band: 0.44, whistle: 0.29 };
const BRASS = mix(SUNFLOWER, INK, 0.1);
/** The rug, in units of the giant, and its pattern. */
const RUG = { thick: 50, step: 26, tile: 112 } as const;

const face = (p: Painter, x: number, y: number, puffed: boolean): void => {
  for (const k of [-10, 10]) p.solid(ell(x + k, y - 14, 9, 10), PAPER, 4, { shade: 0, slip: 0 }).fill(ell(x + k + 2, y - 12, 3.6, 4.6), INK);
  p.solid(ell(x + 2, y, 13, 9), mix(PINK, TOMATO, 0.35), 4.4, { slip: 0.3 });
  if (puffed) for (const k of [-19, 21]) p.fill(ell(x + k, y + 9, 7, 6), mix(PINK, TOMATO, 0.2));
};
/** A musician without legs: they sit. Origin at the seat, 118 high. */
function musician(p: Painter, coat: number, hat: number, drum: boolean): void {
  p.solid(curve([-40, 4, -42, -40, -34, -84, 0, -104, 34, -84, 42, -40, 40, 4], true), mix(PAPER, TOMATO, 0.3), 6, { shade: 0.4, slip: 0.8 });
  p.solid([-42, 6, -43, -40, 0, -32, 43, -40, 42, 6], coat, 6, { shade: 0.45, slip: 0.8 });
  p.solid([-20, -98, 20, -98, 15, -130, -15, -130], hat, 5.4, { shade: 0.4, slip: 0.6 }).line([0, -130, 14, -138, 26, -122], 3.6, { ends: [1, 1] });
  face(p, 0, -66, !drum);
  p.line(curve([-20, -50, 0, -40, 20, -50], false), 8, { ends: [0.4, 0.4] });
}

/** Whoever has come along with the rule of a place, for `Along`: ordered in the print shop. */
function paint(): { canvas: HTMLCanvasElement; pics: Record<string, Pic> } {
  const at = new PicAtlas<string>();
  at.add('drummer', [-56, -148, 60, 16], (p) => musician(p, TURQUOISE, TOMATO, true));
  at.add('piper', [-56, -148, 60, 16], (p) => musician(p, PINK, mix(INK, TURQUOISE, 0.3), false));
  at.add('drum', [-58, -52, 60, 56], (p) => {
    p.solid(ell(0, 0, 48, 42), PAPER, 7, { shade: 0.32, slip: 1 }).line(ell(0, 0, 36, 31), 3, { closed: true, color: mix(TOMATO, INK, 0.2) });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      p.line([40 * Math.cos(a), 35 * Math.sin(a), 47 * Math.cos(a + 0.2), 41 * Math.sin(a + 0.2)], 4, { color: TOMATO });
    }
  });
  at.add('stick', [-14, -8, 14, 66], (p) => void p.line([0, 60, 0, 6], 9, { ends: [1, 1] }).line([0, 58, 0, 8], 3.6, { color: SUNFLOWER, ends: [1, 1] }).solid(ell(0, 2, 8, 8), TOMATO, 4, { slip: 0.2 }));
  at.add('zurna', [-12, -28, 96, 30], (p) => {
    p.solid([0, -6, 58, -9, 84, -22, 84, 22, 58, 9, 0, 6], mix(TOMATO, SUNFLOWER, 0.35), 5.4, { shade: 0.4, slip: 0.6 });
    for (const x of [18, 30, 42]) p.fill(ell(x, -2, 3.2, 3.2), INK);
    p.line([-8, 0, 2, 0], 5, { ends: [1, 1] });
  });
  at.add('note', [-22, -34, 26, 22], (p) => void p.fill(ell(-6, 8, 10, 7, -0.4), INK).line([3, 6, 3, -24, 18, -12], 5, { ends: [1, 0.4] }));

  // -- a steam whistle on a pipe, as the factory has one
  at.add('whistle', [-50, -156, 52, 18], (p) => {
    p.solid(rrect(-13, -56, 26, 68, 4), mix(INK, TURQUOISE, 0.34), 6, { shade: 0.4, slip: 0.6 }).solid(rrect(-22, -4, 44, 16, 5), mix(INK, TURQUOISE, 0.34), 6, { slip: 0.6 });
    p.solid(rrect(-24, -92, 48, 38, 7), BRASS, 6, { shade: 0.45, slip: 0.9 }).line([-24, -72, 24, -72], 7);
    p.solid(poly(-28, -98, 28, -98, 20, -138, -20, -138), BRASS, 6, { shade: 0.45, slip: 0.9 }).solid(ell(0, -142, 9, 8), TOMATO, 5, { slip: 0.3 });
    p.line([20, -34, 40, -34, 42, -20], 5.4, { ends: [1, 1] }).solid(ell(42, -14, 8, 8), TOMATO, 4.6, { slip: 0.3 });
  });
  at.add('steam', [-46, -46, 48, 48], (p) => void p.solid(curve([-34, 6, -30, -18, -8, -34, 16, -28, 34, -8, 30, 18, 8, 34, -18, 28], true), PAPER, 5.4, { shade: 0.25, slip: 0.6 }).line(arc(-4, 2, 14, 13, 0.4, 3.6, 8), 3.6, { ends: [1, 0.4] }));

  // -- one tile of a rug, and its fringe
  const { thick, tile } = RUG;
  at.add('rug', [0, -8, tile, thick + 10], (p) => {
    p.fill([-6, 0, tile + 6, 0, tile + 6, thick, -6, thick], TOMATO);
    p.fill([-6, 6, tile + 6, 6, tile + 6, 11, -6, 11], SUNFLOWER).fill([-6, thick - 11, tile + 6, thick - 11, tile + 6, thick - 6, -6, thick - 6], SUNFLOWER);
    for (const x of [tile * 0.25, tile * 0.75]) p.solid(poly(x - 17, thick / 2, x, thick / 2 - 8, x + 17, thick / 2, x, thick / 2 + 8), x < tile / 2 ? TURQUOISE : PAPER, 3.4, { slip: 0 });
    p.line([-6, 0, tile + 6, 0], 6, { press: 0 }).line([-6, thick, tile + 6, thick], 7, { press: 0 });
  }, 1.2);
  at.add('fringe', [-34, -6, 6, thick + 8], (p) => {
    for (let i = 0; i < 7; i++) p.line([0, 3 + i * 7.3, -15, 2 + i * 7.7, -27, 5 + i * 7.9], 4.6, { ends: [1, 0.6] }).line([0, 3 + i * 7.3, -24, 4 + i * 7.9], 1.8, { color: SUNFLOWER });
    p.line([1, 0, 1, thick], 6, { press: 0 });
  }, 1.2);

  at.add('zed', [-26, -30, 28, 30], (p) => void p.text('Z', 0, 20, 56, PAPER, { font: 'Tabela Display', outline: 9, slip: 0 }));
  const stamp = (color: number, no: boolean) => (p: Painter): void => {
    p.line(ell(0, 0, 50, 50, 0, 26), 8, { closed: true, color, press: 0.3 }).line(ell(0, 0, 38, 38, 0, 22), 3.4, { closed: true, color, press: 0.3 });
    if (no) p.line([-20, -20, 20, 20], 9, { color, ends: [0.7, 0.7] }).line([20, -20, -20, 20], 9, { color, ends: [0.7, 0.7] });
    else p.line([-21, 2, -6, 18, 22, -17], 10, { color, ends: [0.7, 0.7] });
  };
  at.add('stamp', [-60, -60, 60, 60], stamp(mix(TOMATO, INK, 0.12), false));
  at.add('stampNo', [-60, -60, 60, 60], stamp(mix(INK, TURQUOISE, 0.2), true));
  return { canvas: at.print(1024, 1.3), pics: at.pics };
}

interface Puff { pic: string; x: number; y: number; vx: number; vy: number; age: number; life: number; size: number }
const P = { x: 0, y: 0, angle: 0 };

/**
 * Night Shift: the rule of another place has come along with a giant, and one has to see it. The ten have their own things on them (`art/`); what a guest
 * brings hangs here: a rug under the foot, a drum and a pipe on the roof, a steam whistle, stamps on the skin, and the sleep over the face. All of it
 * follows the same `GiantPose` as the giant itself, and what the giant does by itself (it leans, its people jump) is left to it.
 */
export class Along {
  readonly view = new Container({ label: 'guests' });
  private readonly texture: Texture;
  private readonly batch: InkBatch;
  private readonly pics: Record<string, Pic>;
  private readonly jobs: (() => void)[];
  private readonly count: number;
  private done = false;
  private time = 0;
  private slid = 0;
  private roll = 0;
  private hit = 0;
  private last = 0;
  private wait = 0;
  private readonly puffs: Puff[] = [];
  private dice = 3;

  constructor() {
    const { made, jobs } = printShop.apart(() => paint());
    this.pics = made.pics;
    this.texture = Texture.from(made.canvas, true);
    this.texture.source.autoGenerateMipmaps = true;
    this.jobs = [...jobs, ...strips(this.texture.source)];
    this.count = this.jobs.length;
    this.batch = new InkBatch(this.texture.source, 'guests');
    this.view.addChild(this.batch.view);
  }
  destroy(): void {
    this.batch.destroy();
    this.texture.destroy(true);
    this.view.destroy({ children: true });
  }
  /** Paint for so many milliseconds. Returns how much is done, 0..1. */
  paint(ms: number): number {
    if (this.done) return 1;
    const till = performance.now() + ms;
    while (this.jobs.length > 0 && performance.now() < till) this.jobs.shift()!();
    this.done = this.jobs.length === 0;
    return this.done ? 1 : 1 - this.jobs.length / this.count;
  }

  private random(): number {
    this.dice = (Math.imul(this.dice, 1103515245) + 12345) & 0x7fffffff;
    return this.dice / 0x7fffffff;
  }
  /** Height of the roof there, as it is drawn. */
  private static roof(line: readonly number[], x: number): number {
    let top = 0;
    for (let i = 0; i < line.length; i += 2) {
      const j = (i + 2) % line.length;
      const [x0, y0, x1, y1] = [line[i]!, line[i + 1]!, line[j]!, line[j + 1]!];
      if ((x0 <= x) === (x1 <= x)) continue;
      top = Math.min(top, y0 + ((x - x0) / (x1 - x0)) * (y1 - y0));
    }
    return top;
  }

  /** After the giant has moved. */
  update(giant: GiantView | null, pose: GiantPose, guests: readonly RuleId[], dt: number): void {
    this.time += dt;
    const { batch: b, pics } = this;
    this.view.visible = giant !== null && !giant.gone && (guests.length > 0 || this.puffs.length > 0) && this.paint(6) === 1;
    if (!this.view.visible || !giant) return;
    const { body, art } = giant;
    const [l, t, r, foot] = art.box;
    const line = art.outline;
    // Whatever is on the roof goes in last, and holds on to its hat.
    const inside = Math.max(0, Math.min(1, ((pose.door ?? 0) - 0.66) / 0.26));
    // Towers are drawn smaller than the others: whoever sits on one has to be larger.
    const small = (1 - inside) * (art.upright ? 1.7 : 1.32);
    body.at((l + r) / 2, foot, P);
    b.begin(P.x, P.y);
    const wide = r - l;
    if (guests.includes('stamps')) for (const s of pose.stamps ?? []) {
      const age = s.age ?? 1;
      const k = (1 + 1.1 * Math.max(0, 1 - age * 6) ** 2) * 1.05;
      const [x, y] = [l + wide * (0.16 + 0.68 * s.u), t + (foot - t) * (0.24 + 0.6 * s.v)];
      const [cos, sin] = [Math.cos(s.rot ?? -0.2) * k, Math.sin(s.rot ?? -0.2) * k];
      b.bent(pics[s.ok === false ? 'stampNo' : 'stamp']!, 5, 5, (px, py, o) => body.at(x + px * cos - py * sin, y + px * sin + py * cos, o), Math.min(1, 0.3 + age * 6) * (1 - (s.used ?? 0)) * (1 - inside));
    }
    if (guests.includes('carpet')) this.rug(giant, pose, dt);
    const roof = (u: number): void => {
      const x = l + wide * u;
      body.spot(x, Along.roof(line, x) + 6, P);
    };
    if (guests.includes('band')) {
      const loud = pose.band ?? 0.3;
      const beat = pose.beat ?? 0;
      // Nine eighths: they hit on the first, the third, the fifth and the seventh.
      const nine = beat * 9;
      const at = [0, 2, 4, 6].findLast((n) => nine >= n) ?? 0;
      if (at !== this.last) {
        this.last = at;
        this.hit = 1;
        if (small > 0.5 && this.random() < 0.35 + 0.5 * loud) {
          roof(SEATS.band! + 0.13);
          this.puff('note', P.x + 80, P.y - 150, 70 + 90 * this.random(), -170, 1.1, 0.9);
        }
      }
      this.hit *= Math.pow(2, -dt / 0.06);
      const hop = 10 * (0.4 + loud) * this.hit;
      roof(SEATS.band!);
      const [x0, y0, a0] = [P.x, P.y, P.angle];
      b.pic(pics.drummer!, { x: x0, y: y0 - hop, rot: a0 + 0.05 * Math.sin(nine), sx: small * (1 + 0.05 * this.hit), sy: small * (1 - 0.06 * this.hit) });
      b.pic(pics.drum!, { x: x0 + 34 * small, y: y0 - 34 * small - hop, rot: a0, sx: small });
      b.pic(pics.stick!, { x: x0 + (62 - 18 * this.hit) * small, y: y0 - (96 - 40 * this.hit) * small - hop, rot: a0 + 0.9 - 0.7 * this.hit, sx: small });
      roof(SEATS.band! + 0.14);
      const sway = 0.12 * Math.sin(nine * 0.7);
      b.pic(pics.piper!, { x: P.x, y: P.y - hop * 0.7, rot: P.angle + sway, sx: small });
      b.pic(pics.zurna!, { x: P.x + 8 * small, y: P.y - 50 * small - hop * 0.7, rot: P.angle - 0.3 - 0.45 * loud + sway * 1.6, sx: small * (1 + 0.08 * this.hit) });
    }
    if (guests.includes('whistle')) {
      const blow = pose.whistle ?? 0;
      roof(SEATS.whistle!);
      const shake = blow > 0.05 ? 3.4 * blow * Math.sin(this.time * 74) : 0;
      b.pic(pics.whistle!, { x: P.x + shake, y: P.y, rot: P.angle, sx: small, sy: small * (1 + 0.09 * blow) });
      this.wait -= dt;
      if (blow > 0.12 && this.wait <= 0 && small > 0.4) {
        this.wait = 0.07;
        this.puff('steam', P.x + (this.random() - 0.5) * 24, P.y - 200, (this.random() - 0.5) * 200, -260 - 320 * blow, 0.8, 0.55 + 0.75 * blow);
      }
    }
    if (guests.includes('asleep') && (pose.awake ?? 0) < 0.3 && (pose.door ?? 0) < 0.2) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.wait = 1.15;
        body.spot(art.mouth.x + 60, art.mouth.y - 60, P);
        this.puff('zed', P.x, P.y, 60, -96, 2.4, 0.8);
      }
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const q = this.puffs[i]!;
      q.age += dt;
      if (q.age >= q.life) {
        this.puffs.splice(i, 1);
        continue;
      }
      const u = q.age / q.life;
      q.x += q.vx * dt;
      q.y += q.vy * dt * (1 - 0.6 * u);
      b.pic(pics[q.pic]!, { x: q.x, y: q.y, rot: 0.2 * Math.sin(this.time * 3 + i), sx: q.size * (0.5 + 0.8 * Math.min(1, u * 3)) }, Math.min(1, (1 - u) * 3));
    }
    b.end(this.time);
  }
  private puff(pic: string, x: number, y: number, vx: number, vy: number, life: number, size: number): void {
    if (this.puffs.length < 24) this.puffs.push({ pic, x, y, vx, vy, age: 0, life, size });
  }

  /** It lies under all of the foot and sticks out before the face. When it glides, a wave runs along it to the door. */
  private rug(giant: GiantView, pose: GiantPose, dt: number): void {
    const { batch: b, pics } = this;
    const { body, art } = giant;
    const [l, , r] = art.box;
    const go = Math.max(0, Math.min(1, pose.carpet ?? 0));
    this.slid = approach(this.slid, go, 0.05, dt);
    this.roll += dt * (go > 0 ? 900 : 0) * go;
    const { tile, step } = RUG;
    const from = l - 90;
    const to = r - 40;
    const map = (x: number, y: number, o: { x: number; y: number }): void => {
      // As far as the giant stands on it, it goes where the foot goes.
      body.at(Math.max(l, x), 0, o);
      const out = Math.max(0, l - x);
      const high = this.slid * 17 * Math.sin((x + this.roll * 0.6) * 0.021) + (out > 0 ? -0.0016 * out * out * (0.5 + 1.4 * this.slid) + 2.4 * Math.sin(this.time * 3 + out * 0.05) : 0);
      o.x -= out;
      o.y += y - 6 + Math.min(4, high);
    };
    const shift = -(this.roll % tile);
    for (let x = from + shift; x < to; x += tile) {
      // The pattern runs on, the rug stays: what sticks out at its ends is not drawn.
      const [a, z] = [Math.max(from, x), Math.min(to, x + tile)];
      if (z - a < 2) continue;
      const p = pics.rug!;
      const [u0, v0, u1, v1] = p.uv;
      const cut: Pic = { box: [a - x, p.box[1], z - x, p.box[3]], uv: [u0 + ((u1 - u0) * (a - x)) / tile, v0, u0 + ((u1 - u0) * (z - x)) / tile, v1] };
      b.bent(cut, Math.max(1, Math.round((z - a) / step)), 1, (px, py, o) => map(x + px, py, o));
    }
    b.bent(pics.fringe!, 2, 1, (px, py, o) => map(from + px, py, o));
  }
}
