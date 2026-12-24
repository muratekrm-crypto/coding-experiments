import { InkBatch } from '../ink.ts';
import { mix, PAPER, PINK } from '../palette.ts';
import { clamp01, smooth } from './camera.ts';
import { STEPS, type Folk } from './folk.ts';

export const ROWS = 11;
/** The rafts swim between these rows. */
export const DEEP = 6;
const MOST = 1500;
/** Pixels between two people in a row, when all of them are there. */
const GAP = 25;

interface Runner {
  row: number;
  look: number;
  /** Place in the row, 0..1 round. */
  at: number;
  /** How much faster than the others. */
  own: number;
  phase: number;
  size: number;
  /** Comes when the flood is at least so high, and goes when it falls below that. */
  rank: number;
  here: number;
}

export interface Flood {
  /** The road, in the picture: where the wheels stand. */
  lane: number;
  /** The picture. */
  left: number;
  right: number;
  /** 0..1: how many are in it. */
  flow: number;
  /** It has come so far; everybody right of it, up to the door. */
  front: number;
  /** Where they come from. */
  source: number;
  /** Seconds since the music began: they hop in time. */
  beat: number;
}

/** A million people run home. Drawn from printed ones, ten rows deep; they swell and hop with the band. */
export class River {
  readonly back: InkBatch;
  readonly front: InkBatch;
  private readonly all: Runner[] = [];
  private readonly rows: Runner[][] = Array.from({ length: ROWS }, () => []);
  private readonly place = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };
  /** In the picture now. */
  count = 0;

  constructor(private readonly folk: Folk, rnd: () => number) {
    this.back = new InkBatch(folk.texture.source, 'river, far side');
    this.front = new InkBatch(folk.texture.source, 'river, near side');
    this.back.boil = this.front.boil = 0.4;
    for (let i = 0; i < MOST; i++) {
      const row = i % ROWS;
      const r: Runner = { row, look: Math.floor(rnd() * folk.pics.length), at: rnd(), own: rnd() * 2 - 1, phase: rnd(), size: 0.86 + 0.22 * rnd(), rank: rnd(), here: 0 };
      this.all.push(r);
      this.rows[row]!.push(r);
    }
  }

  destroy(): void {
    this.back.destroy();
    this.front.destroy();
  }

  /** The feet of row `r` at x: further away is higher. */
  surface(r: number, x: number, f: Flood): number {
    const deep = r / (ROWS - 1);
    const mid = Math.sin(Math.PI * Math.min(1, deep * 1.15));
    const swell = 17 * Math.sin(x * 0.0052 + f.beat * (Math.PI / 2.4)) + 9 * Math.sin(x * 0.0131 + f.beat * (Math.PI / 1.2) + 1);
    // The first of them come as a wave.
    const crest = f.front > f.left - 400 ? 96 * Math.exp(-(((x - f.front - 190) / 210) ** 2)) : 0;
    return f.lane - 26 + 176 * Math.pow(deep, 1.25) - f.flow * mid * (40 + swell) - crest * mid;
  }

  update(f: Flood, dt: number): void {
    const { folk, place, back, front } = this;
    const long = f.right - f.left + 240;
    const need = Math.min(1, (long / GAP) * ROWS / MOST);
    this.count = 0;
    back.begin();
    front.begin();
    for (let r = 0; r < ROWS; r++) {
      const b = r <= DEEP ? back : front;
      const near = 0.8 + 0.34 * (r / (ROWS - 1));
      // What is far is paler, or a crowd is a carpet.
      const pale = 0.34 * (1 - r / (ROWS - 1));
      b.wash = pale > 0.03 ? { color: mix(PAPER, PINK, 0.35), k: pale, keep: 0.25 } : null;
      for (const p of this.rows[r]!) {
        p.at -= ((p.own * 95 + 10) * dt) / long;
        p.at -= Math.floor(p.at);
        const x = f.left - 120 + p.at * long;
        const wanted = p.rank < need * f.flow && x > f.front + 60 * p.own && x < f.source;
        // Nobody comes from nowhere: they join and leave at the edges, or duck behind the others.
        const edge = Math.min(x - f.left + 120, f.right + 120 - x) < 60;
        p.here = edge ? (wanted ? 1 : 0) : clamp01(p.here + (wanted ? dt * 6 : -dt * 2.2));
        if (p.here <= 0) continue;
        const t = f.beat / 0.6 + p.phase * 0.34 + r * 0.08;
        const hop = Math.abs(Math.sin(t * Math.PI));
        const y = this.surface(r, x, f) + (1 - smooth(0, 1, p.here)) * 90;
        const step = Math.floor((f.beat * 5.4 + p.phase * STEPS) % STEPS);
        const k = near * p.size;
        place.x = x;
        place.y = y - hop * 15 * k;
        place.rot = -0.05 + 0.07 * Math.sin((t + p.phase) * Math.PI);
        place.sx = k * (1 + 0.05 * (1 - hop));
        place.sy = k * (1 - 0.07 * (1 - hop));
        b.pic(folk.pics[p.look]![step]!, place);
        this.count++;
      }
    }
    back.end(f.beat);
    front.end(f.beat);
  }
}
