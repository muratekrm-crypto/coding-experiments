import { Container } from 'pixi.js';
import { HandView } from '../../render/hand.ts';
import { InkBatch } from '../../render/ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO, TURQUOISE } from '../../render/palette.ts';
import { CAST, PeopleView, restRing, type Look, type PersonDraw } from '../../render/people.ts';
import { paintUi, type UiArt } from '../art.ts';
import { clamp01, lerp, smooth } from '../kit.ts';

/** Middles of the four pictures, on the sheet; and half of the side of each. */
export const PLACES = [-342, -114, 114, 342] as const;
/** The same for the second page, with one picture for each act after the first. */
export const LATER: readonly (readonly number[])[] = [[], [0], [-150, 150], [-270, 0, 270]];
const Y = -82;
const HALF = 98;
/** A breath, a trip, a touch: seconds. */
const BREATH = 2.6;
const TRIP = 2.2;
const TAP = 1.5;
/** A round of the pictures of the later acts. */
const ROUND = 3;

type Put = (text: string, x: number, y: number, size: number, color: number, o?: { rot?: number; outline?: number; scale?: number }) => void;

/**
 * "How it works": the whole game in four small pictures that move. In: they breathe out, and the hand shoves. Tight: more for each. GO: the coins go
 * into the purse. And the purse buys what is lit. Made of the things that hang in the game itself, so that one knows them again. The origin is the middle
 * of the sheet; the words come from `HOW` and are written by the menu, over it.
 */
export class How {
  readonly view = new Container({ label: 'how', visible: false });
  private readonly back: InkBatch;
  private readonly front: InkBatch;
  private readonly folk = new PeopleView({ max: 9 });
  private readonly hand = new HandView();
  private readonly mine: UiArt | null;
  private readonly art: UiArt;
  private readonly people: PersonDraw[];
  /** Those in the belly, on the second page. */
  private readonly crowd: PersonDraw[];
  private time = 0;

  constructor(art?: UiArt) {
    this.mine = art ? null : paintUi();
    this.art = art ?? this.mine!;
    this.back = new InkBatch(this.art.source, 'how back');
    this.front = new InkBatch(this.art.source, 'how front');
    this.back.boil = this.front.boil = 0.35;
    const one = (name: string, id: number, x: number, y: number, rest: number, mood: PersonDraw['mood'], tilt = 0): PersonDraw => {
      const look = { ...CAST[name]!, seed: (id * 0.37) % 1, left: null, right: null } as unknown as Look;
      return { pose: { id, x, y: Y + y, vx: 0, vy: 0, tilt, rest, ray: restRing(look, rest), squeeze: 0, wall: 0 }, look, mood, crowd: false, legs: 0, arms: 'none' };
    };
    const [a, b] = PLACES;
    const names = Object.keys(CAST).filter((n) => n !== 'driver' && n !== 'cat');
    const name = (i: number): string => names[i % names.length]!;
    this.people = [
      one('auntie', 1, a + 34, 18, 44, 'calm'),
      one(name(1), 2, b - 46, 44, 38, 'squeezed', 0.2), one(name(2), 3, b + 14, 52, 38, 'squeezed', -0.1), one(name(3), 4, b + 58, 24, 34, 'shocked', -0.3),
      one(name(4), 5, b - 56, -20, 34, 'shocked', 0.3), one(name(5), 6, b, -6, 38, 'squeezed', 0.1),
    ];
    this.crowd = [0, 1, 2, 3].map((i) => one(name(6 + i), 11 + i, 0, 0, i === 1 ? 26 : 30, 'squeezed', i % 2 ? 0.2 : -0.15));
  }

  destroy(): void {
    this.back.destroy();
    this.front.destroy();
    this.folk.destroy();
    this.hand.destroy();
    this.mine?.texture.destroy(true);
    this.view.destroy({ children: true });
  }

  /** `later` = 0: the basics; or so many pictures of what has come after the first act. */
  update(dt: number, put: Put, later = 0): void {
    if (this.view.children.length === 0) this.view.addChild(this.back.view, this.folk.view, this.hand.view, this.front.view);
    this.time += dt;
    if (later > 0) return this.acts(dt, later);
    const { back: b, front: f, art, time: t } = this;
    const [x1, x2, x3, x4] = PLACES;
    b.begin();
    f.begin();
    for (const x of PLACES) {
      const box = (r: number): number[] => [x - r, Y - r, x + r, Y - r - 1, x + r + 1, Y + r, x - r, Y + r];
      b.area(box(HALF + 5), INK);
      b.area(box(HALF), x === x4 ? mix(TURQUOISE, INK, 0.5) : mix(SUNFLOWER, PAPER, 0.45));
    }

    // 1. Into the door, as they breathe out.
    const u = (t % BREATH) / BREATH;
    const out = Math.sin(clamp01(u / 0.55) * Math.PI);
    b.area([x1 + 18, Y - 82, x1 + HALF, Y - 82, x1 + HALF, Y + 84, x1 + 18, Y + 84], INK);
    b.area([x1 + 26, Y - 74, x1 + HALF, Y - 74, x1 + HALF, Y + 76, x1 + 26, Y + 76], mix(TURQUOISE, INK, 0.55));
    b.ribbon([x1 + 18, Y - HALF, x1 + 18, Y + HALF], 9, INK);
    b.ribbon([x1 + 18, Y - HALF, x1 + 18, Y + HALF], 5, TOMATO);
    const auntie = this.people[0]!;
    auntie.pose.x = x1 + 12 + 34 * smooth(out);
    auntie.mood = u < 0.5 ? 'exhale' : u > 0.8 ? 'hold' : 'calm';
    for (let i = 0; i < 3; i++) {
      const v = clamp01(u * 2.4 - i * 0.16);
      if (v > 0 && v < 1) f.pic(art.pic.blob!, { x: x1 + 58 + i * 12, y: Y - 34 - 44 * v - i * 5, rot: i, sx: 0.62 * Math.sin(v * Math.PI) });
    }
    this.hand.update({ x: x1 - 26 + 34 * smooth(out), y: Y + 20, gesture: 'push', press: 0.8 * out, scale: 0.44 }, dt);

    // 2. Tight: the star says how many times the fare.
    const k = 0.5 + 0.5 * Math.sin(t * 2.1);
    b.ribbon([x2 - 92, Y - 58, x2 - 92, Y + 90, x2 + 92, Y + 90, x2 + 92, Y - 58], 7, INK);
    b.ribbon([x2 - 92, Y - 58, x2 - 92, Y + 90, x2 + 92, Y + 90, x2 + 92, Y - 58], 3.6, TOMATO);
    for (const p of this.people.slice(1)) p.pose.squeeze = 0.3 + 0.4 * k;
    const star = { x: x2 + 40, y: Y - 58, rot: -0.12 + 0.06 * Math.sin(t * 3), sx: 0.86 + 0.12 * k };
    f.pic(art.pic.star!, star);
    put('×3', star.x - 2, star.y + 14, 40, PAPER, { rot: star.rot, outline: 4 });

    // 3. GO!, and all of them pay.
    const w = (t % TRIP) / TRIP;
    const pull = Math.sin(clamp01(w / 0.24) * Math.PI) * 14;
    b.ribbon([x3 - 46, Y - HALF, x3 - 46, Y - 56 + pull], 5, INK);
    b.ribbon([x3 - 46, Y - HALF, x3 - 46, Y - 56 + pull], 2, SUNFLOWER);
    b.pic(art.pic.pear!, { x: x3 - 46, y: Y - 60 + pull, sx: 0.86 });
    const gulp = Math.max(0, Math.sin(clamp01((w - 0.45) / 0.5) * Math.PI));
    b.pic(art.pic.purseBack!, { x: x3 + 34, y: Y + 92, sx: 0.86, sy: 0.86 * (1 + 0.1 * gulp) });
    for (let i = 0; i < 5; i++) {
      const v = clamp01((w - 0.2 - i * 0.09) / 0.34);
      if (v > 0 && v < 1) b.pic(art.pic.coin!, { x: lerp(x3 - 60 + i * 22, x3 + 34, v), y: lerp(Y + 60 - 26 * (i % 2), Y + 24, v) - 96 * v * (1 - v) * 2, rot: v * 5, sx: 0.8 * (0.4 + 0.6 * Math.abs(Math.cos(v * 7 + i))), sy: 0.8 });
    }
    b.pic(art.pic.purseFront!, { x: x3 + 34, y: Y + 92, sx: 0.86 });

    // 4. What is lit can be bought.
    b.area([x4 - HALF, Y - 74, x4 + HALF, Y - 74, x4 + HALF, Y + 62, x4 - HALF, Y + 62], SUNFLOWER);
    b.pic(art.pic['hang:benches'] ?? art.pic['hang:']!, { x: x4 - 52, y: Y - 62, rot: 0.08 * Math.sin(t * 2.4), sx: 0.84 });
    b.pic(art.pic.tag!, { x: x4 - 24, y: Y - 2, sx: 0.98 });
    const q = (t % TAP) / TAP;
    const tap = q > 0.4 && q < 0.6 ? Math.sin(((q - 0.4) / 0.2) * Math.PI) : 0;
    put('60', x4 + 36, Y - 7, 42, INK);
    f.ribbon([x4 - 12, Y + 19, x4 + 86, Y + 19], 19 * (1 - 0.1 * tap), INK);
    f.ribbon([x4 - 9, Y + 19, x4 + 83, Y + 19], 15 * (1 - 0.1 * tap), TOMATO);
    put('BUY', x4 + 37, Y + 30, 30, PAPER, { scale: 1 - 0.1 * tap });
    const near = q < 0.4 ? smooth(q / 0.4) : q < 0.6 ? 1 : 1 - smooth((q - 0.6) / 0.4);
    f.pic(art.pic.finger!, { x: x4 + 62 + 8 * (1 - near), y: Y + 40 + 18 * (1 - near), rot: -0.3, sx: 0.84 });
    b.end(t);
    f.end(t);
    this.folk.update(this.people, dt);
  }

  /** The second page. */
  private acts(dt: number, n: number): void {
    const { back: b, front: f, art, time: t } = this;
    const xs = LATER[n]!;
    b.begin();
    f.begin();
    const field = [mix(TURQUOISE, PAPER, 0.4), mix(PINK, PAPER, 0.3), mix(TOMATO, PAPER, 0.45)];
    xs.forEach((x, i) => {
      const box = (r: number): number[] => [x - r, Y - r, x + r, Y - r - 1, x + r + 1, Y + r, x - r, Y + r];
      b.area(box(HALF + 5), INK);
      b.area(box(HALF), field[i]!);
    });
    const u = (t % ROUND) / ROUND;
    const round = (x: number, y: number, r: number, k = 1): number[] => Array.from({ length: 24 }, (_, i) => (i % 2 ? y + r * k * Math.sin((Math.floor(i / 2) / 12) * Math.PI * 2) : x + r * Math.cos((Math.floor(i / 2) / 12) * Math.PI * 2)));

    // II. The air goes where the hand pushes it, and out at the door.
    const x2 = xs[0]!;
    const go = smooth(clamp01((u - 0.18) / 0.42));
    const gone = clamp01((u - 0.6) / 0.16);
    b.area([x2 - 62, Y - 74, x2 + HALF, Y - 74, x2 + HALF, Y + 76, x2 - 62, Y + 76], INK);
    b.area([x2 - 54, Y - 66, x2 + HALF, Y - 66, x2 + HALF, Y + 68, x2 - 54, Y + 68], mix(TURQUOISE, INK, 0.55));
    for (const [y0, y1] of [[-74, -30], [44, 76]] as const) for (const [w, c] of [[15, INK], [9, PINK]] as const) b.ribbon([x2 - 58, Y + y0, x2 - 58, Y + y1], w, c);
    const [px, r] = [lerp(x2 + 44, x2 - 22, go), 34 * (1 - gone)];
    if (r > 2) {
      f.area(round(px, Y + 8, r + 5), INK);
      f.area(round(px, Y + 8, r), mix(TURQUOISE, PAPER, 0.72));
      f.disc(px - r * 0.36, Y + 8 - r * 0.4, r * 0.18, PAPER);
    }
    for (let i = 0; i < 4; i++) {
      const v = clamp01((u - 0.6 - i * 0.04) / 0.26);
      if (v > 0 && v < 1) f.pic(art.pic.blob!, { x: x2 - 66 - 46 * v, y: Y + 6 - (16 + 12 * i) * v + 8 * i, rot: i, sx: 0.6 * Math.sin(v * Math.PI) });
    }
    const back = smooth(clamp01((u - 0.72) / 0.2));
    const hand = { x: lerp(px + 30, x2 + 74, back), y: Y + 14, gesture: 'open' as const, press: 0.7 * (go > 0 && back === 0 ? 1 : 0), angle: Math.PI - 0.1, scale: 0.36 };
    this.hand.update({ ...hand, angle: -0.35 }, dt);
    this.crowd.forEach((p, i) => {
      // They fill the room that the air has left.
      p.pose.x = x2 + [6, 74, 30, 70][i]! - (i % 2 ? 6 : 16) * gone * (1 - back);
      p.pose.y = Y + [-40, -34, 46, 40][i]!;
      p.mood = gone > 0.2 ? 'exhale' : 'squeezed';
    });

    // III. The small bus: a click, full, and it is a parcel.
    if (n > 1) {
      const x3 = xs[1]!;
      b.area([x3 - 84, Y - 78, x3 + 84, Y - 78, x3 + 84, Y + 80, x3 - 84, Y + 80], INK);
      b.area([x3 - 76, Y - 70, x3 + 76, Y - 70, x3 + 76, Y + 72, x3 - 76, Y + 72], mix(PINK, PAPER, 0.55));
      const folded = clamp01((u - 0.62) / 0.08) * (1 - clamp01((u - 0.95) / 0.05));
      const tap = u > 0.22 && u < 0.32 ? Math.sin(((u - 0.22) / 0.1) * Math.PI) : 0;
      const fat = 1 + 0.34 * smooth(clamp01((u - 0.32) / 0.28));
      if (folded < 1) b.pic(art.pic.toy!, { x: x3, y: Y + 46, rot: 0.04 * Math.sin(t * 20) * (u > 0.32 ? 1 : 0), sx: 2.15 * fat * (1 - folded) * (1 - 0.08 * tap), sy: 2.15 * (1 - folded) * fat * (1 + 0.06 * tap) });
      if (folded > 0) {
        const h = 40 * folded * (1 + 0.16 * Math.sin(clamp01((u - 0.62) / 0.2) * Math.PI));
        const sq = (r: number): number[] => [x3 - h * 1.15 - r, Y + 8 - h - r, x3 + h * 1.15 + r, Y + 8 - h - r, x3 + h * 1.15 + r, Y + 8 + h + r, x3 - h * 1.15 - r, Y + 8 + h + r];
        b.area(sq(5), INK);
        b.area(sq(0), SUNFLOWER);
        for (const line of [[x3, Y + 8 - h, x3, Y + 8 + h], [x3 - h * 1.15, Y + 8, x3 + h * 1.15, Y + 8]]) {
          b.ribbon(line, 13, INK);
          b.ribbon(line, 8, TOMATO);
        }
      }
      const near = u < 0.22 ? smooth(u / 0.22) : u < 0.34 ? 1 : 1 - smooth(clamp01((u - 0.34) / 0.12));
      if (near > 0) f.pic(art.pic.finger!, { x: x3 + 16 + 40 * (1 - near), y: Y + 22 + 40 * (1 - near) - 5 * tap, rot: -0.3, sx: 0.62 * Math.min(1, near * 3) });
    }

    // IV. A house goes in at the door, as everybody else does.
    if (n > 2) {
      const x4 = xs[2]!;
      b.area([x4 + 26, Y - 86, x4 + HALF, Y - 86, x4 + HALF, Y + 88, x4 + 26, Y + 88], INK);
      b.area([x4 + 34, Y - 78, x4 + HALF, Y - 78, x4 + HALF, Y + 80, x4 + 34, Y + 80], mix(TURQUOISE, INK, 0.55));
      const inn = smooth(clamp01((u - 0.3) / 0.36));
      const out = smooth(clamp01((u - 0.86) / 0.1));
      const x = x4 - 30 + 70 * inn - 140 * (out > 0 ? 1 - out : 0) * (u > 0.86 ? 1 : 0);
      const thin = 1 - 0.24 * Math.sin(inn * Math.PI);
      const wall = (r: number): number[] => [x - 40 - r, Y + 78 * 1 + r * 0.4, x - 40 - r, Y - 40 * (2 - thin) - r, x + 40 + r, Y - 40 * (2 - thin) - r, x + 40 + r, Y + 78 + r * 0.4];
      b.area(wall(5), INK);
      b.area(wall(0), SUNFLOWER);
      for (const [w, c] of [[17, INK], [9, TOMATO]] as const) b.ribbon([x - 46, Y - 44 * (2 - thin), x + 46, Y - 44 * (2 - thin)], w, c);
      for (const dy of [-14, 24]) for (const dx of [-20, 20]) {
        b.area([x + dx - 11, Y + dy - 13, x + dx + 11, Y + dy - 13, x + dx + 11, Y + dy + 12, x + dx - 11, Y + dy + 12], INK);
        if (dy < 0) b.disc(x + dx, Y + dy, 7, PAPER);
      }
      // It has a face, of course.
      for (const dx of [-18, 22]) b.disc(x + dx, Y - 13, 3.4, INK);
      f.pic(art.pic.finger!, { x: x - 50, y: Y + 30, rot: 1.35, sx: 0.8 });
      for (const [w, c] of [[14, INK], [8, inn > 0 && inn < 1 ? SUNFLOWER : PINK]] as const) for (const [y0, y1] of [[-90, -58], [82, 92]] as const) f.ribbon([x4 + 30, Y + y0, x4 + 30, Y + y1], w, c);
    }
    b.end(t);
    f.end(t);
    this.folk.update(this.crowd, dt);
  }
}
