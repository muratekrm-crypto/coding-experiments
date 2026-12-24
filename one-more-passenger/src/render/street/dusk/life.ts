import { Container, type TextureSource } from 'pixi.js';
import type { Rng } from '../../../engine/rng.ts';
import type { PersonDraw } from '../../people.ts';
import { printShop, type InkBatch } from '../../ink.ts';
import { ROW_Y, wrap } from '../backdrop.ts';
import type { Extra, Outlook, Stop, Surroundings } from '../types.ts';
import { INK, mix, PAPER, PINK, ROSE, TURQUOISE, SUNFLOWER } from './colors.ts';
import { DISTRICT_IDS, WINDOWS, type CityLight, type DistrictId, type PlaceId } from './light.ts';
import { PANE } from './pen.ts';
import { clamp01, lerp, round, wave } from './place.ts';
import { PLACES } from './places/index.ts';
import { KEEP, Quarter, type Mood } from './quarter.ts';
import { BLOCK_LIGHT, BLOCK_PERIOD, blockLights, HILL, QUARTER, ranks, SPARKS, TOWNSCAPE } from './skyline.ts';
import { HOUSES, WALL, WATER } from './street.ts';

/** Where the main thing of a place stands in the window at rest, in parts of its width: beside the bus, behind the giant. */
const HERO = 0.17;
/** A district reaches so far to the left and right of it. Beyond that: any street. */
const LEFT = 1300;
const RIGHT = 3700;
const FOOT = 938;
const GAP = 64;
/** The houses between two districts come in fours. */
const FOUR = HOUSES.reduce((n, h) => n + h.w + GAP, 0);
const FAR_ORDER = Object.fromEntries(DISTRICT_IDS.map((id, i) => [id, ranks(WINDOWS[id], 40 + i)])) as Record<DistrictId, Float32Array>;
const TOWN_LIGHTS = TOWNSCAPE.map((t) => blockLights(t.kind));
const TOWN_ORDER = ranks(TOWN_LIGHTS.reduce((n, l) => n + l.length, 0), 77);
/** The ink over the houses at night, and in the last hour. */
const NIGHT = mix(mix(INK, TURQUOISE, 0.24), PINK, 0.05);
const DAWN = mix(mix(PINK, INK, 0.4), SUNFLOWER, 0.12);
/** Stars: across the window and down from its top, 0..1, and how bright. */
const STARS = Array.from({ length: 46 }, (_, i) => [wrap(i * 0.6180339 + 0.13, 1), Math.pow(wrap(i * 0.7548776 + 0.31, 1), 1.25) * 0.62, 0.35 + 0.65 * wrap(i * 0.5698402, 1)] as const);
const NOWHERE: Stop = { name: '', row: [], things: [], cat: { x: 540, y: FOOT - 2 }, pigeons: { x: 1716, y: 990, w: 330 } };

/** Clouds of the evening: where in a round of 3600, how large, how fast. */
const CLOUDS = [['cloud0', 700, 150, 1.2, 5], ['cloud1', 1500, 250, 1, 7], ['cloud0', 2500, 90, 1.4, 4], ['cloud1', 3250, 210, 1.1, 6], ['cloud1', 1900, -80, 1.5, 5], ['cloud0', 200, -200, 1.5, 4]] as const;

interface Ground {
  id: PlaceId;
  /** The main thing, in units of the row and of the lane at this stop at rest. Told once, when it comes in sight. */
  hero: number;
  lane: number;
  /** Where the pole of the stop is in the lane, and what the window showed of the lane then. */
  pole: number;
  wide: number;
  seen: boolean;
  gone: number;
  memo: Record<string, number>;
}

/** Act IV: ten districts and the empty street after them. It knows nothing of the rules but `CityLight`. */
export class DuskLife implements Extra {
  readonly views = { row: new Container({ label: 'district row' }), lane: new Container({ label: 'district walk' }), front: new Container({ label: 'district front' }) };
  /** 0 .. 1: share of the million that is aboard, a moment later. */
  private late = 0;
  /** At night: how much of the town is dark. */
  private unlit: number | null = null;
  private get out(): number {
    return this.unlit ?? this.late;
  }
  /** 0 .. 1 from midnight to dawn; null in the story. */
  private night: number | null = null;
  /** For sky and street: the hours of the story end at 1, those of the night go from 2 to 3. */
  get hour(): number {
    return this.night === null ? this.late : 2 + this.night;
  }
  private readonly places = new Map<number, Ground>();
  private readonly quarters = new Map<PlaceId, Quarter>();
  private readonly orders: TextureSource[] = [];
  private readonly poke = { pop: 0, honk: 0, burst: 0, pay: 0 };
  private readonly stops = new Map<number, Stop>();
  private light: CityLight | null = null;
  private frame = 0;
  private dt = 0;
  private place = 0;

  constructor(_rng: Rng, private readonly detail = 1) {
    // The bus comes to this one first, nearly always.
    this.want(DISTRICT_IDS[0]!);
  }

  // -- what happens
  burst(): void { this.poke.burst = 1; }
  pop(): void { this.poke.pop = 1; }
  honk(): void { this.poke.honk = 1; }
  pay(): void { this.poke.pay = 1; }
  settle(): void { /* Nobody of the place is alive but the cat. */ }
  folk(_out: PersonDraw[]): void { /* They are all in the queue. */ }
  over(): void { /* Nothing before them. */ }

  // -- places
  stop(place: number): Stop {
    const g = this.places.get(place);
    if (!g) return NOWHERE;
    const { id } = g;
    let s = this.stops.get(place);
    // The pole stands at the very left, or giant and bus would hide it.
    if (!s || s.name !== PLACES[id].name || !g.pole) this.stops.set(place, (s = {
      ...NOWHERE, name: PLACES[id].name,
      things: id === 'last' || !g.lane ? [] : [{ pic: 'pole', x: g.pole = g.lane - g.wide * (HERO - 0.034), y: FOOT, shade: 40 }, { pic: `n_${id}`, x: g.pole, y: FOOT - 290 }],
    }));
    return s;
  }
  houses(place: number): { id: PlaceId; x: number } | null {
    const g = this.places.get(place);
    return g ? { id: g.id, x: g.hero } : null;
  }
  private assign(place: number, id: PlaceId | undefined): void {
    if (!id || this.places.get(place)?.id === id) return;
    this.places.set(place, { id, hero: 0, lane: 0, pole: 0, wide: 0, seen: false, gone: this.dark(id), memo: {} });
  }
  private dark(id: PlaceId): number {
    return id === 'last' ? 1 : clamp01(this.light?.dark[id] ?? 0);
  }

  // -- pictures
  private want(id: PlaceId): Quarter {
    let q = this.quarters.get(id);
    if (!q) {
      const { patient } = printShop;
      printShop.patient = true;
      try {
        this.quarters.set(id, (q = new Quarter(id, this.detail, this.views)));
      } finally {
        printShop.patient = patient;
      }
      this.orders.push(q.texture.source);
    }
    q.used = this.frame;
    return q;
  }
  fresh(): TextureSource[] {
    return this.orders.splice(0);
  }
  /** For the lab: what is there, and how large. */
  cost(): { districts: string[]; megabytes: number } {
    const all = [...this.quarters.values()];
    return { districts: all.map((q) => `${q.id}${q.ready ? '' : ' …'}`), megabytes: Math.round(all.reduce((n, q) => n + q.megabytes, 0)) };
  }

  plan(dt: number, o: Outlook): void {
    this.dt = dt;
    this.place = o.place;
    const first = this.frame++ === 0;
    const { city } = o;
    this.light = city ?? this.light;
    if (city) {
      if (o.side === 'comes') this.assign(o.place + 1, city.ahead ?? city.here);
      else {
        this.assign(o.place, city.here);
        if (o.way > 0 || o.speed > 0) this.assign(o.place + 1, city.ahead);
      }
    }
    for (const k of this.places.keys()) if (k < o.place - 1 || k > o.place + 1) this.places.delete(k);
    const wanted = [o.place, o.place + 1].flatMap((k) => this.places.get(k)?.id ?? []);
    for (const id of wanted) this.want(id);
    for (const id of city?.soon ?? []) if (this.quarters.has(id) || this.quarters.size < KEEP || [...this.quarters.values()].some((q) => q.used < this.frame)) {
      if (new Set([...wanted, id]).size > KEEP) break;
      wanted.push(id);
      this.want(id);
    }
    for (const q of [...this.quarters.values()].sort((a, b) => a.used - b.used)) if (this.quarters.size > KEEP && q.used < this.frame) {
      this.quarters.delete(q.id);
      q.destroy();
    }

    this.night = this.light?.night ?? null;
    const late = clamp01(this.light?.aboard ?? 0);
    this.unlit = this.night === null ? null : this.dark('pier');
    this.late = first ? late : lerp(late, this.late, Math.pow(2, -dt / 0.7));
    for (const g of this.places.values()) g.gone = Math.abs(g.gone - this.dark(g.id)) < 1e-4 ? this.dark(g.id) : lerp(this.dark(g.id), g.gone, Math.pow(2, -dt / 0.25));
    for (const k of ['pop', 'honk', 'burst', 'pay'] as const) this.poke[k] *= Math.pow(2, -dt / 0.22);
  }

  /** Where the districts are, as far as this layer shows them. Freezes the place of those that come in sight. */
  update(_dt: number, s: Surroundings): void {
    for (const { place, x } of s.near) {
      const g = this.places.get(place);
      if (!g || g.seen) continue;
      g.hero = s.seen.x + s.seen.width * HERO;
      if (x + g.hero - LEFT < s.seen.x + s.seen.width) g.seen = true;
    }
  }

  // -- pale prints
  private wash(gone: number, air = 0): Mood['wash'] {
    if (this.night !== null) {
      // By night all is one dark print, and what is far away nearly the sky. In the last hour the colours come back.
      const dawn = clamp01((this.night - 0.84) / 0.16);
      return { color: mix(NIGHT, DAWN, dawn), k: lerp(0.6, 0.34, dawn) + 1.4 * air, keep: 0.1 };
    }
    const k = 1 - (1 - (0.74 + air) * Math.pow(gone, 1.25)) * (1 - 0.4 * this.late ** 2);
    return { color: mix(mix(ROSE, PAPER, 0.62), mix(PAPER, PINK, 0.06), clamp01(this.late * 1.1)), k, keep: 0.5 - 1.6 * air };
  }

  far(b: InkBatch, s: Surroundings): void {
    const period = QUARTER * 10;
    const base = ROW_Y - HILL;
    const shift = wrap(s.run * 0.07, period);
    const { night } = this;
    if (night !== null) this.stars(b, s, night);
    b.wash = night !== null ? { color: mix(mix(INK, TURQUOISE, 0.34), mix(PINK, PAPER, 0.4), clamp01((night - 0.8) / 0.2)), k: 0.86, keep: 0 } : { color: mix(PINK, PAPER, 0.55), k: 0.85 * clamp01((this.late - 0.5) / 0.5), keep: 0 };
    for (const [pic, x0, y, k, speed] of CLOUDS) {
      let x = x0 - wrap(s.run * 0.07 + s.time * speed, 3600);
      x += Math.ceil((s.seen.x - 320 - x) / 3600) * 3600;
      for (; x - 320 < s.seen.x + s.seen.width; x += 3600) b.pic(s.pics[pic]!, { x, y, sx: k });
    }
    b.wash = null;
    // The hill they stand on.
    const hill = night !== null ? mix(mix(INK, TURQUOISE, 0.2), mix(PINK, INK, 0.4), clamp01((night - 0.8) / 0.2)) : mix(mix(ROSE, PINK, 0.2), PAPER, clamp01(this.late * 0.94));
    b.area([s.seen.x - 20, base - 4, s.seen.x + s.seen.width + 20, base - 4, s.seen.x + s.seen.width + 20, ROW_Y + 90, s.seen.x - 20, ROW_Y + 90], hill, (_x, y) => (y < base + 60 ? 0.1 : 0.45) * (1 - this.late));
    DISTRICT_IDS.forEach((id, i) => {
      let x = i * QUARTER + 90 - shift;
      x += Math.ceil((s.seen.x - 220 - x) / period) * period;
      const gone = this.dark(id);
      const order = FAR_ORDER[id];
      for (; x - 220 < s.seen.x + s.seen.width; x += period) {
        b.wash = this.wash(gone * 0.9, 0.12);
        b.pic(s.pics[`q_${id}`]!, { x, y: base });
        b.wash = null;
        SPARKS[id].forEach(([dx, dy], k) => {
          if (order[k]! <= gone) return;
          const tw = 1 + 0.12 * Math.sin(s.time * 2.1 + k * 1.7 + i);
          b.pic(s.pics.spark!, { x: x + dx, y: base + dy, sx: tw });
        });
      }
    });
  }

  private stars(b: InkBatch, s: Surroundings, night: number): void {
    const high = ROW_Y - HILL - s.seen.y;
    for (const [u, v, k] of STARS) {
      // The faint ones go out first.
      const on = clamp01((0.8 + 0.12 * k - night) / 0.06);
      if (on <= 0) continue;
      const tw = (0.55 + 0.75 * k) * on * (1 + 0.22 * Math.sin(s.time * (1.1 + 2 * k) + 40 * u));
      b.pic(s.pics.star!, { x: s.seen.x + u * s.seen.width, y: s.seen.y + v * high, sx: tw });
    }
  }

  town(b: InkBatch, s: Surroundings): void {
    const shift = wrap(s.run * 0.26, BLOCK_PERIOD);
    let k = 0;
    TOWNSCAPE.forEach((t, i) => {
      const lights = TOWN_LIGHTS[i]!;
      const first = k;
      k += lights.length;
      let x = t.x - shift;
      x += Math.ceil((s.seen.x - 180 - x) / BLOCK_PERIOD) * BLOCK_PERIOD;
      for (; x - 180 < s.seen.x + s.seen.width; x += BLOCK_PERIOD) {
        const y = ROW_Y + t.y;
        b.wash = this.wash(this.late * 0.95, 0.06);
        b.pic(s.pics[`block${t.kind}`]!, { x, y });
        b.wash = null;
        lights.forEach(([dx, dy], j) => {
          if (TOWN_ORDER[first + j]! > this.out) b.pic(s.pics.pane!, { x: x + dx, y: y + dy, sx: BLOCK_LIGHT.w / 20, sy: BLOCK_LIGHT.h / 25 });
        });
      }
    });
  }

  private mood(g: Ground, s: Surroundings, place: number): Mood {
    // Only the place where the bus is hears it.
    const here = place === this.place;
    return { time: s.time, dt: this.dt, wind: s.wind, gone: g.gone, poke: here ? this.poke : { pop: 0, honk: 0, burst: 0, pay: 0 }, memo: g.memo, wash: this.wash(g.id === 'last' ? 0.62 : g.gone) };
  }
  private *inSight(s: Surroundings, at: (g: Ground) => number): Generator<{ g: Ground; place: number; x: number; q: Quarter }> {
    for (const { place, x } of s.near) {
      const g = this.places.get(place);
      if (!g) continue;
      const mid = x + at(g);
      if (mid + RIGHT + 600 < s.seen.x || mid - LEFT - 400 > s.seen.x + s.seen.width) continue;
      const q = this.want(g.id);
      // It should have been painted on the way. If not, now.
      q.finish();
      yield { g, place, x: mid, q };
    }
  }

  row(b: InkBatch, s: Surroundings): void {
    for (const q of this.quarters.values()) q.hide();
    const from = s.edge ? Math.max(s.seen.x, s.edge.x + 1000) : s.seen.x;
    const to = s.seen.x + s.seen.width;
    // Any street between the districts: it belongs to the one before it, so that it stays behind with it.
    const known = s.near.flatMap(({ place, x }) => { const g = this.places.get(place); return g ? [{ x0: x + g.hero - LEFT, x1: x + g.hero + RIGHT, g }] : []; }).sort((p, q) => p.x0 - q.x0);
    if (known.length === 0) this.anyStreet(b, s, wrap(-s.run * 0.84, FOUR) - FOUR + s.seen.x, 1, from, to, s.edge?.x);
    else {
      this.anyStreet(b, s, known[0]!.x0, -1, from, Math.min(to, known[0]!.x0), s.edge?.x);
      known.forEach((k, i) => this.anyStreet(b, s, k.x1, 1, Math.max(from, k.x1), Math.min(to, known[i + 1]?.x0 ?? Infinity), s.edge?.x));
    }
    for (const k of known) if (PLACES[k.g.id].water) {
      b.wash = this.wash(k.g.gone);
      for (const [dy, v] of [[-12, 1], [16, -1]] as const) for (let x = k.x0 + 120; x < k.x1 - 200; x += WATER) {
        if (x + WATER < Math.max(from, k.x0) || x - WATER > to) continue;
        b.pic(s.pics.water!, { x: x + WATER / 2 + 14 * v * wave(s.time * 0.13), y: ROW_Y + dy + 5 * wave(s.time * 0.19 + (v > 0 ? 0 : 0.4)) });
      }
    }
    if (s.edge) {
      b.wash = null;
      b.pic(s.pics.gate!, { x: s.edge.x + 520, y: ROW_Y });
    }
    for (const { g, place, x, q } of this.inSight(s, (g) => g.hero)) q.drawRow(x, ROW_Y, this.mood(g, s, place), wrap(-s.run * 0.84, 4096), s.edge ? s.edge.x : s.seen.x, to);
  }
  private anyStreet(b: InkBatch, s: Surroundings, start: number, way: 1 | -1, from: number, to: number, edge?: number): void {
    if (to <= from) return;
    const wash = this.wash(this.late * 0.9);
    const n0 = way > 0 ? Math.max(0, Math.floor((from - start) / WALL)) : Math.max(0, Math.floor((start - to) / WALL));
    b.wash = wash;
    for (let i = n0; ; i++) {
      const x = start + way * (i + 0.5) * WALL;
      if (way > 0 ? x - WALL / 2 > to : x + WALL / 2 < from) break;
      if (edge !== undefined && x - WALL / 2 < edge) continue;
      b.pic(s.pics.yard!, { x, y: ROW_Y });
    }
    const first = way > 0 ? Math.max(0, Math.floor((from - start) / FOUR)) : Math.max(0, Math.floor((start - to) / FOUR));
    for (let four = first; ; four++) {
      let x = start + way * four * FOUR + (way > 0 ? 0 : -FOUR);
      if (way > 0 ? x > to : x + FOUR < from) return;
      for (const [i, h] of HOUSES.entries()) {
        const mid = x + GAP / 2 + h.w / 2;
        x += h.w + GAP;
        if (mid + h.w / 2 < from || (way > 0 && mid - h.w / 2 > to) || (way > 0 && to < s.seen.x + s.seen.width && mid + h.w / 2 > to)) continue;
        b.wash = wash;
        b.pic(s.pics[h.pic]!, { x: mid, y: ROW_Y });
        b.wash = null;
        h.lights.forEach(([lx, ly, w, hh], j) => {
          const k = clamp01((((i * 13 + j * 7 + four * 5) % 29) + 0.5) / 29);
          if (k > this.out) b.pic(s.pics[`lit${(i + j * 3 + four) % 7 < 4 ? 0 : (i + j) % 4}`]!, { x: mid + lx + w / 2, y: ROW_Y + ly + hh / 2, sx: (w - 6) / PANE.w, sy: (hh - 6) / PANE.h });
        });
        if (i % 2) continue;
        b.wash = wash;
        b.pic(s.pics.lamppost!, { x: mid + h.w / 2 + GAP / 2, y: ROW_Y + 8 });
        b.wash = null;
        if (this.late < 0.86 + 0.04 * i) b.pic(s.pics.lamplight!, { x: mid + h.w / 2 + GAP / 2, y: ROW_Y + 8 });
      }
    }
  }

  lane(s: Surroundings): void {
    const from = s.edge ? s.edge.x : s.seen.x;
    const to = s.seen.x + s.seen.width;
    for (const { place } of s.near) {
      const g = this.places.get(place);
      if (g && !(g.lane && g.seen)) [g.lane, g.wide, g.pole] = [s.seen.x + s.seen.width * HERO, s.seen.width, 0];
    }
    for (const { g, place, x, q } of this.inSight(s, (g) => g.lane)) {
      const m = this.mood(g, s, place);
      q.drawWalk(x, FOOT, m, wrap(-s.run, 4096), from, to);
      const ox = x - g.lane;
      if (!s.edge) q.drawFront((f) => s.seen.x + f * s.seen.width + ox * 1.5, s.seen.y + s.seen.height, s.seen.height / 1080, m, s.seen.x, to);
    }
  }

  /** What the wind has, once the street is empty. */
  front(b: InkBatch, s: Surroundings): void {
    const last = this.places.get(this.place)?.id === 'last';
    const much = last ? 1 : clamp01((this.late - 0.72) / 0.2);
    if (much <= 0 || s.edge) return;
    const u = Math.min(2.2, s.seen.height / 1080);
    const go = (pic: string, long: number, off: number, high: number, spin: number): void => {
      const p = round(s.time + off, long);
      const x = s.seen.x - 160 + (s.seen.width + 320) * (p + 0.03 * wave(p * 5));
      const hop = Math.abs(Math.sin(p * Math.PI * 7)) * (0.35 + 0.65 * Math.abs(wave(p * 2.3)));
      b.pic(s.pics[pic]!, { x, y: 1030 - high * hop * u, rot: spin * wave(p * 6), sx: u * (0.9 + 0.15 * wave(s.time * 0.9)), sy: u * (0.9 - 0.15 * wave(s.time * 0.9)) }, 1);
    };
    go('bag', 21, 6, 260, 0.6);
    if (much > 0.6) go('paper', 13, 2, 70, 2.4);
  }

  destroy(): void {
    for (const q of this.quarters.values()) q.destroy();
    this.quarters.clear();
  }
}
