import { Container, type Renderer } from 'pixi.js';
import { InkBatch } from '../ink.ts';
import { makeLook, PeopleView, type PersonDraw } from '../people.ts';
import { Actor } from './actor.ts';
import { creditSheet, type Raft, type Sheet } from './art.ts';
import { clamp01, lerp, smooth } from './camera.ts';
import { CARDS, type Journey } from './cards.ts';
import { castFor } from './cast.ts';
import { Folk, STEPS } from './folk.ts';
import { Photos } from './photos.ts';
import { DEEP, River, type Flood } from './river.ts';
import { Windows } from './windows.ts';

/**
 * When what happens in the music, in seconds from its first note (`audio/music/credits.ts`: bars of 2.4 s): one lute; then all four acts, two
 * districts to each; everybody; and the way home.
 */
export const SCORE = { door: 0.55, flood: 9.6, go: 11.6, home: 105.6, end: 115.2 } as const;
const TITLE = { from: 10.1, stay: 3.6 } as const;
const FIRST = 14.9;
const EACH = 3.7;
/** A card comes, stays to be read, and goes. */
const COMES = 0.8;
const STAYS = 2.8;
const GOES = 0.9;

/** So long after the flood has begun it takes the driver along. */
export const SWEPT = 0.17;
/** How far the flood has come after `since` seconds, in pixels from the door. */
export const surge = (since: number): number => 120 + since * 1500 + 500 * since * since;

interface Float {
  raft: Raft;
  at: number;
  stay: number;
  riders: Actor[];
  x: number;
  y: number;
  rot: number;
}

export interface Tide extends Omit<Flood, 'front' | 'source' | 'beat'> {
  /** The door in the picture. */
  door: { x: number; y: number };
}

/** The river with its rafts, its riders and its cards. Everything in the units of the picture; the town behind it belongs to somebody else. */
export class Credits {
  readonly view = new Container({ label: 'credits' });
  readonly folk: Folk;
  readonly river: River;
  /** For the boards of the garages on the way: hang it on `garageMount`. */
  readonly photos: Photos;
  /** For the houses of the last street. */
  readonly windows: Windows;
  private readonly sheet: Sheet;
  private readonly floats: Float[];
  private readonly cards: InkBatch;
  private readonly jets: InkBatch;
  private readonly inside = new PeopleView({ max: 12 });
  private readonly on = new PeopleView({ max: 16 });
  private readonly sat: PersonDraw[] = [];
  private readonly stood: PersonDraw[] = [];
  private readonly spray: { land: number; look: number; late: number; high: number; spin: number }[];
  /** The driver, who only wanted to hold the door. */
  readonly surfer = new Actor(makeLook('driver', 7));
  /** The numbers of now on the cards that have one. */
  readonly fill: (journey: Journey) => void;
  private readonly place = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

  constructor(renderer: Renderer, journey: Journey, rnd: () => number) {
    this.folk = new Folk(renderer);
    this.river = new River(this.folk, rnd);
    const { sheet, rafts, title, fill } = creditSheet(journey);
    this.fill = fill;
    this.sheet = sheet;
    this.photos = new Photos(sheet);
    this.windows = new Windows(sheet);
    this.cards = new InkBatch(sheet.source, 'cards');
    this.jets = new InkBatch(this.folk.texture.source, 'out of the door');
    this.cards.boil = 0.5;
    this.jets.boil = 0.4;
    const float = (raft: Raft, at: number, stay: number, who: readonly string[]): Float => ({
      raft, at, stay, x: 0, y: 0, rot: 0,
      riders: who.flatMap((w, i) => castFor(w, i)).slice(0, 4).map((look) => Object.assign(new Actor(look), { size: look.kind === 'wrestler' ? 44 : 37 })),
    });
    this.floats = [float(title, TITLE.from, TITLE.stay, ['tourist', 'student']), ...CARDS.map((c, i) => float(rafts[i]!, FIRST + i * EACH, STAYS, c.who ?? []))];
    this.spray = Array.from({ length: 64 }, () => ({ land: rnd(), look: Math.floor(rnd() * this.folk.pics.length), late: rnd(), high: rnd(), spin: rnd() * 2 - 1 }));
    this.view.addChild(this.river.back.view, this.jets.view, this.inside.view, this.cards.view, this.on.view, this.river.front.view);
    this.view.visible = false;
  }

  destroy(): void {
    this.river.destroy();
    this.photos.destroy();
    this.windows.batch.destroy();
    this.cards.destroy();
    this.jets.destroy();
    this.inside.destroy();
    this.on.destroy();
    this.folk.destroy();
    this.sheet.source.destroy();
    this.view.destroy();
  }

  /** Something to paint or to print: one small thing. True = it can begin. */
  work(ms: number): boolean {
    if (!this.sheet.work(ms) || !this.photos.work(ms)) return false;
    if (!this.folk.ready) this.folk.work();
    return this.folk.ready;
  }
  get left(): number {
    return this.sheet.left + (this.folk.ready ? 0 : 1);
  }

  /** The card that can be read now, and where: for tests. */
  card(t: number): string | null {
    const k = this.floats.findIndex((f) => t >= f.at + COMES * 0.7 && t < f.at + COMES + f.stay);
    return k < 0 ? null : k === 0 ? 'title' : CARDS[k - 1]!.id;
  }

  update(t: number, tide: Tide, dt: number): void {
    this.view.visible = true;
    const { cards, place, sat, stood } = this;
    const { left, right, door } = tide;
    const long = right - left;
    const since = t - SCORE.flood;
    // It runs through the picture from the door on; later they come from further up the street.
    const wave = since < 0 ? right + 900 : Math.min(door.x, right) - surge(since);
    const flood: Flood = { ...tide, front: Math.max(left - 900, wave), source: door.x < right + 300 ? door.x + 40 : 1e9, beat: Math.max(0, since) };
    if (since < 0) flood.flow = 0;
    this.river.update(flood, dt);

    cards.begin();
    sat.length = stood.length = 0;
    // The next one shoves the one before out of the picture. How else.
    let shoved = 1e9;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]!;
      const u = t - f.at;
      const all = COMES + f.stay + GOES;
      if (u < 0 || u > all) continue;
      const { raft } = f;
      // The wide window gives them more room, the tall one less.
      const mid = (left + right) / 2;
      const k = Math.min(1, (long - 60) / (raft.half * 2));
      const drift = Math.min(120, long * 0.06);
      const near = clamp01(1 - u / COMES) ** 3;
      const off = clamp01((u - COMES - f.stay) / GOES) ** 3;
      f.x = Math.min(shoved - raft.half * k - 30, mid + drift * (0.5 - (u - COMES) / f.stay) * 2 + near * (right + raft.half + 80 - mid) - off * (mid + raft.half + 380 - left));
      shoved = f.x - raft.half * k;
      const swim = this.river.surface(DEEP, f.x, flood);
      f.y = swim - (raft.poles ?? 92) - 34 + 9 * Math.sin(u * 2.6 + f.at);
      f.rot = 0.022 * Math.sin(u * 2.1 + f.at) - 0.05 * near + 0.06 * off;
      const [c, s] = [Math.cos(f.rot) * k, Math.sin(f.rot) * k];
      const at = (x: number, y: number): [number, number] => [f.x + x * c - y * s, f.y + x * s + y * c];
      if (raft.poles) for (const x of [-raft.half * 0.86, raft.half * 0.86]) {
        const [px, py] = at(x, -60);
        cards.pic(this.sheet.pics.pole!, { x: px, y: py, rot: f.rot * 0.5, sx: k });
      }
      const pic = this.sheet.pics[raft.pic]!;
      if (raft.cloth) {
        const wave = raft.pic.startsWith('fold') || raft.pic === 'cat' ? 11 : 7;
        cards.bent(pic, 22, 3, (x, y, o) => {
          const sway = wave * Math.sin(x * 0.011 - u * 5.2);
          const [px, py] = at(x + 0.25 * sway, y + sway * (0.45 + 0.55 * Math.abs(x / raft.half)));
          o.x = px;
          o.y = py;
        });
      } else cards.pic(pic, Object.assign(place, { x: f.x, y: f.y, rot: f.rot, sx: k, sy: k }));
      f.riders.forEach((a, i) => {
        const seats = raft.seats;
        const [sx, sy] = seats[i % seats.length]!;
        const [px, py] = at(sx + (i >= seats.length ? 90 : 0), sy);
        // In time with everybody else, each a little late.
        const beat = Math.abs(Math.sin((flood.beat / 0.6 + i * 0.2) * Math.PI));
        a.x = px;
        a.y = py + (raft.behind ? -44 : 4);
        a.up = 0.16 * beat;
        a.squash = 0.09 * (1 - beat);
        a.tilt = f.rot + 0.05 * Math.sin(u * 3 + i);
        a.legs = raft.behind ? 0.4 : 1;
        const cheer = Math.floor(flood.beat / 1.2 + i) % 3 === 0;
        a.arms = cheer ? 'flail' : 'auto';
        a.mood = near > 0.02 ? 'flying' : a.look.kind === 'sleeper' ? 'asleep' : 'calm';
        a.lookAt = cheer ? null : { x: a.x + 60 * (i % 2 ? -1 : 1), y: a.y + 300 };
        (raft.behind ? sat : stood).push(a.write());
      });
    }
    cards.end(t);
    this.surf(t, flood, sat);
    this.inside.update(sat, dt);
    this.on.update(stood, dt);
    this.shoot(t, flood, door);
  }

  /** Between the cards the driver comes by, on the hands of the others, and not of their own free will. */
  private surf(t: number, flood: Flood, out: PersonDraw[]): void {
    const { surfer: a } = this;
    for (const [from, seconds] of [[SCORE.flood + SWEPT, 1.7], [38.2, 5.4], [70.9, 5.6]] as const) {
      const u = (t - from) / seconds;
      if (u < 0 || u > 1) continue;
      const long = flood.right - flood.left;
      const first = from < SCORE.go;
      a.x = first ? lerp(flood.source - 420, flood.left - 140, u * (0.6 + 0.4 * u)) : flood.left - 90 + u * (long + 200);
      a.size = 42;
      a.tilt = -1.35 + 0.2 * Math.sin(t * 5);
      a.y = this.river.surface(DEEP, a.x, flood) - 74 + 14 * Math.sin(t * 5.2);
      a.legs = 0.7;
      a.mood = 'flying';
      a.arms = 'flail';
      out.push(a.write());
    }
  }

  /** Out of the lips they fly in a bow, and land running. */
  private shoot(t: number, f: Flood, door: { x: number; y: number }): void {
    const { jets, folk, place } = this;
    jets.begin();
    const since = t - SCORE.flood;
    if (since > 0 && door.x < f.right + 500) {
      this.spray.forEach((p, i) => {
        const LONG = 0.62 + 0.3 * p.high;
        const u = since - (i / this.spray.length) * 0.9;
        if (u < 0) return;
        const v = (u % 0.9) / LONG;
        if (v > 1) return;
        const row = Math.floor(p.late * 11);
        const x1 = door.x - 120 - 620 * p.land;
        const y1 = this.river.surface(row, x1, f);
        place.x = lerp(door.x + 30 * (p.land - 0.5), x1, v);
        place.y = lerp(door.y + 30, y1, v * v) - (90 + 190 * p.high) * 4 * v * (1 - v);
        place.rot = p.spin * 2.4 * v * (1 - v) * 4 - 0.3;
        const k = lerp(0.45, 1, smooth(0, 0.22, v)) * (0.84 + 0.03 * row);
        place.sx = k * lerp(0.7, 1, smooth(0, 0.3, v));
        place.sy = k * lerp(1.35, 1, smooth(0, 0.3, v));
        jets.pic(folk.pics[(p.look + Math.floor(u / 0.9) * 7) % folk.pics.length]![Math.floor(t * 9 + i) % STEPS]!, place);
      });
    }
    jets.end(t);
  }
}
