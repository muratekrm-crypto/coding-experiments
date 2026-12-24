import { Rng } from '../engine/rng.ts';
import type { Game } from '../core/index.ts';
import type { InkBatch } from '../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TURQUOISE } from '../render/palette.ts';
import { LANE } from '../render/scene.ts';
import { trip } from '../render/street/trip.ts';
import { PLAYERS } from '../render/street/moods/looks.ts';
import { Actor, type MoodView } from '../render/street/moods/view.ts';
import { PeopleView, type PersonDraw } from '../render/people.ts';
import { JOINT, SCALE } from './camera.ts';
import type { Sound } from './sound.ts';
import type { Stage } from './stage.ts';

/** What can come up between two stops. Every one of them once, in a new order, before any comes again. */
export const TURNS = ['bumps', 'bend', 'lorry', 'baker', 'hen', 'tunnel'] as const;
export type Turn = (typeof TURNS)[number];

/** The bump in the road that lasts from `a` to `b`, 0 at both ends. */
const hump = (t: number, a: number, b: number): number => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));
const DARK = mix(INK, TURQUOISE, 0.12);

/**
 * Something happens on the way from stop to stop, each time something else, and it is over with the ride. Only for the eye: the rules know
 * nothing of it. It goes by how far the bus has come, so a hurried ride has all of it too, only faster.
 */
export class Ride {
  readonly near: InkBatch;
  /** Whoever sits at another wheel. */
  private readonly folk = new PeopleView({ max: 2, boil: 0.8 });
  private readonly drivers = { baker: new Actor(11, PLAYERS.baker(5), 60), lorry: new Actor(12, PLAYERS.trucker(8), 62) };
  private readonly seen: PersonDraw[] = [];
  turn: Turn | null = null;
  private before = 0;
  private time = 0;

  constructor(private readonly stage: Stage, private readonly sound: Sound, private readonly art: MoodView, private game: Game) {
    this.near = art.batch('ride');
    stage.room.addChild(this.folk.view, this.near.view);
  }

  reset(game: Game): void {
    this.game = game;
    this.turn = null;
    this.before = 0;
  }

  /** Somebody cannot wait. */
  hurry(): void {
    const { stage, sound } = this;
    sound.play('horn', { mood: 'happy', x: 1400, gain: -3 });
    sound.play('driveOff', { load: 0.2, x: 1300, toX: 1500, gain: -3 });
    stage.rig.tilt.kick(-0.6);
    stage.shake.add(0.14);
    this.toss(140, -420);
  }

  /** What comes up after this stop. */
  static at(seed: number, place: number): Turn {
    const n = TURNS.length;
    const bag = (round: number): Turn[] => new Rng(`${seed} ride ${round}`).shuffle([...TURNS]);
    const round = Math.floor(place / n);
    const now = bag(round);
    // The first of a bag is never the last of the one before.
    if (round > 0 && bag(round - 1)[n - 1] === now[0]) [now[0], now[1]] = [now[1]!, now[0]!];
    return now[place % n]!;
  }

  /** After the bus and the crowd have moved. */
  frame(dt: number): void {
    const { game, stage } = this;
    const { bus } = game;
    this.time += dt;
    // A town on wheels fills the road from one side to the other: nothing else happens on it.
    const on = bus.phase === 'ride' && !game.city;
    if (on && !this.turn) [this.turn, this.before] = [Ride.at(game.state.seed, bus.place), 0];
    if (!on) this.turn = null;
    stage.push.lean = stage.push.tilt = 0;
    this.near.view.visible = this.folk.view.visible = this.turn !== null;
    stage.crowded = this.turn !== null && this.turn !== 'bend';
    if (!this.turn) return;
    const t = stage.street.trip.way > 0 ? Math.min(1, bus.since / 2.15) : 0;
    const past = (at: number): boolean => this.before < at && t >= at;
    this.near.begin(0, 0);
    this.seen.length = 0;
    this[this.turn](t, past);
    this.near.end(this.time);
    this.folk.update(this.seen, dt);
    this.before = t;
  }

  /** Everybody aboard leaves the floor. */
  private toss(up: number, side = 0): void {
    const { world, inside } = this.stage.crowd;
    for (const b of inside) world.kick(b.id, side * (0.7 + 0.6 * ((b.id * 0.618) % 1)), -up * (0.6 + 0.8 * ((b.id * 0.382) % 1)), side * 0.004);
  }

  private bumps(t: number, past: (at: number) => boolean): void {
    const { stage, sound, near } = this;
    const u = 1 / stage.still;
    const wheel = JOINT + stage.rig.bus.spot('wheel.front').x * SCALE;
    for (const [i, at] of [0.3, 0.42, 0.5, 0.64].entries()) {
      const k = i === 3 ? 1.5 : 0.85;
      // The road has holes where it has no bumps. Each is under the front wheel in its moment.
      const x = wheel + ((trip(at).way - trip(t).way) * stage.street.leg) / stage.k;
      const s: number[] = [];
      for (let j = 0; j < 18; j++) {
        const a = (j / 18) * Math.PI * 2;
        const r = (78 + 16 * Math.sin(j * 2.4 + i)) * k * u;
        s.push(x + Math.cos(a) * r, LANE + 14 * u + Math.sin(a) * r * 0.24);
      }
      near.area(s, INK);
      near.ribbon([x - 100 * k * u, LANE + 30 * u, x - 130 * k * u, LANE + 36 * u, x - 170 * k * u, LANE + 26 * u], [4 * u, 3 * u, 1 * u], INK);
      if (t > at && t < at + 0.06) for (const s of [0, Math.PI]) stage.fx.dust(wheel, LANE - 4, s + (s ? 0.5 : -0.5), k);
      if (!past(at)) continue;
      stage.rig.sag.kick(900 * k);
      stage.rig.tilt.kick(1.1 * k * (i % 2 ? 1 : -1));
      stage.shake.add(0.3 * k);
      this.toss(820 * k);
      sound.play('creak', { strain: 0.5 + 0.2 * k, x: 1000 });
      sound.play('thud', { force: 0.5 * k, oof: i === 3, x: 1000, gain: -4 });
      if (i === 3) sound.play('ay', { x: 900, delay: 0.12 });
    }
  }

  private bend(t: number, past: (at: number) => boolean): void {
    const { stage, sound } = this;
    const k = hump(t, 0.22, 0.52) - 0.9 * hump(t, 0.5, 0.78);
    stage.push.lean = 6500 * k;
    stage.push.tilt = 0.13 * k;
    if (k !== 0) stage.crowd.acting.happen(stage.crowd.inside, k > 0 ? -60 : stage.crowd.body.rear + 60, -200, 260, 'crushed', 0.2);
    if (past(0.24) || past(0.52)) {
      sound.play('slosh', { force: 0.8, x: 1000 });
      sound.play('brake', { load: 0.2, x: 1000, gain: -8 });
    }
    if (past(0.56)) sound.play('giggle', { x: 900 });
  }

  /** Melons, coming the other way, and there is not much road. */
  private lorry(t: number, past: (at: number) => boolean): void {
    const { stage, sound, art } = this;
    const u = 1 / stage.still;
    const { pic } = art;
    const v = stage.app.visible;
    const right = stage.base(v.x + v.width, 0).x;
    const left = stage.base(v.x, 0).x;
    const p = (t - 0.34) / 0.26;
    if (past(0.26)) sound.play('horn', { mood: 'proud', x: 1850, gain: -2 });
    if (past(0.46)) {
      sound.play('horn', { mood: 'nervous', x: 200, delay: 0.1, gain: -6 });
      stage.rig.sway.kick(-260);
      stage.shake.add(0.2);
      this.toss(60, -260);
    }
    if (p < 0 || p > 1) return;
    const x = right + 500 * u - (right - left + 1500 * u) * p;
    this.near.pic(pic['lorry']!, { x, y: LANE + 150 * u + 5 * u * Math.sin(this.time * 40), sx: -1.9 * u, sy: 1.9 * u });
    this.seen.push(this.drivers.lorry.at(x + 82 * 1.9 * u, LANE - 170 * 1.9 * u + 150 * u, { legs: 0, mood: 'annoyed', arms: 'none' }));
    this.stage.crowd.acting.happen(stage.crowd.inside, (x - 1330) / 1.2, -150, 300, 'shocked', 0.3);
  }

  /** The baker's van overtakes, and falls back again. Everybody can smell it. */
  private baker(t: number, past: (at: number) => boolean): void {
    const { stage, sound, art } = this;
    const u = 1 / stage.still;
    const v = stage.app.visible;
    const left = stage.base(v.x, 0).x;
    const right = stage.base(v.x + v.width, 0).x;
    const k = Math.sin(Math.max(0, Math.min(1, (t - 0.12) / 0.74)) * Math.PI);
    if (past(0.2)) sound.play('horn', { mood: 'happy', x: 100, gain: -4 });
    if (past(0.5)) for (const [i, who] of (['dede', 'teyze', 'cocuk'] as const).entries()) sound.play('sigh', { who, x: 800 + 180 * i, delay: 0.08 * i });
    if (k <= 0) return;
    const x = left - 60 * u + (right - left) * 0.7 * k ** 0.8;
    const y = LANE + 140 * u + 3 * u * Math.sin(this.time * 44);
    this.near.pic(art.pic['van']!, { x, y, sx: 1.55 * u, sy: 1.55 * u });
    for (let i = 0; i < 3; i++) {
      const p = (this.time * 1.4 + i / 3) % 1;
      const [sx, sy, big] = [x - (330 + 90 * i + 60 * p) * u, y - (450 + 150 * p) * u, Math.sin(p * Math.PI) * u];
      const curl: number[] = [];
      const wide: number[] = [];
      for (let j = 0; j <= 12; j++) {
        curl.push(sx + 26 * u * Math.sin(j * 0.62 + this.time * 3 + i), sy - 13 * u * j);
        wide.push(Math.sin(((j + 0.6) / 13.2) * Math.PI));
      }
      this.near.ribbon(curl, wide.map((w) => (26 * w + 8) * big), INK);
      this.near.ribbon(curl, wide.map((w) => 26 * w * big), PAPER);
    }
    this.seen.push(this.drivers.baker.at(x - 112 * 1.55 * u, y - 176 * 1.55 * u, { legs: 0, mood: 'waiting', arms: 'none', lookAt: { x: x - 100 * u, y: y - 800 * u } }));
    stage.crowd.acting.happen(stage.crowd.inside, (x - 280 * u - 1330) / 1.2, -150, 340, 'paying', 0.3);
  }

  /** She was there first. */
  private hen(t: number, past: (at: number) => boolean): void {
    const { stage, sound, art } = this;
    const u = 1 / stage.still;
    const v = stage.app.visible;
    const right = stage.base(v.x + v.width, 0).x;
    stage.push.lean = 2600 * hump(t, 0.3, 0.44);
    stage.push.tilt = 0.075 * hump(t, 0.3, 0.46);
    if (past(0.3)) {
      sound.play('brake', { load: 0.7, x: 1300 });
      sound.play('ay', { x: 1000, delay: 0.12 });
      stage.rig.sag.kick(300);
    }
    if (past(0.4)) sound.play('flap', { count: 2, x: 1500 });
    const p = (t - 0.26) / 0.5;
    if (p < 0 || p > 1) return;
    // From under the bumper to the near side of the road, in no hurry until the bus is.
    const run = p < 0.3 ? 0 : (p - 0.3) / 0.7;
    const x = right - (330 + 90 * run) * u - 1900 * u * run * run;
    const y = LANE + (30 + 80 * run) * u;
    const flutter = run > 0 && run < 0.75;
    const hop = flutter ? 60 * Math.abs(Math.sin(this.time * 17)) : 0;
    this.near.pic(art.pic[flutter && Math.sin(this.time * 34) > 0 ? 'hen_flap' : 'hen']!, { x, y: y - hop * u, rot: flutter ? 0.12 * Math.sin(this.time * 34) : 0, sx: -2 * u, sy: 2 * u });
  }

  /** Dark. Only the eyes. */
  private tunnel(t: number, past: (at: number) => boolean): void {
    const { stage, sound, near } = this;
    const { crowd } = stage;
    const u = 1 / stage.still;
    const v = stage.app.visible;
    const a = stage.base(v.x - 60, v.y - 60);
    const b = stage.base(v.x + v.width + 60, v.y + v.height + 60);
    if (past(0.24)) sound.play('horn', { mood: 'happy', x: 1500, gain: -5 });
    if (past(0.36)) sound.play('hmm', { x: 900 });
    if (past(0.47)) sound.play('giggle', { who: 'cocuk', x: 1100 });
    const wide = b.x - a.x;
    // The mouth comes from the front, and so does the light.
    const from = b.x - ((t - 0.26) / 0.09) * wide;
    const to = b.x - ((t - 0.56) / 0.09) * wide;
    if (t < 0.26 || to < a.x) return;
    const [l, r] = [Math.max(a.x, from), Math.min(b.x, to)];
    if (r > l) near.area([l, a.y, r, a.y, r, b.y, l, b.y], DARK, undefined, 0.93);
    for (const x of [from, to]) {
      if (x < a.x || x > b.x) continue;
      near.ribbon([x, a.y, x, b.y], 74 * u, INK);
      near.ribbon([x, a.y, x, b.y], 58 * u, mix(PAPER, INK, 0.35));
      for (let y = a.y + 40 * u; y < b.y; y += 84 * u) near.ribbon([x - 30 * u, y, x + 30 * u, y + 5 * u], 6 * u, INK);
    }
    // They look about, and blink one by one.
    const look = Math.sin(this.time * 2.2);
    for (const p of crowd.people.values()) {
      if (p.role !== 'aboard') continue;
      const o = p.bean;
      const s = stage.lane(o.x, o.y - o.a * 0.12);
      if (s.x < l + 20 || s.x > r - 20) continue;
      if ((this.time * 0.7 + p.id * 0.618) % 1 < 0.07) continue;
      const e = 1.2 * Math.max(9, o.a * 0.23);
      for (const side of [-1, 1]) {
        near.disc(s.x + side * e * 1.05, s.y, e, PAPER);
        near.disc(s.x + side * e * 1.05 + e * 0.4 * look, s.y + 0.1 * e, e * 0.42, INK);
      }
    }
    // The headlight does what it can.
    const lamp = stage.rig.bus.spot('wheel.front');
    const q = stage.onBus(lamp.x + 190 / stage.k, lamp.y - 130 / stage.k);
    if (q.x < r && q.x > l) near.area([q.x, q.y, q.x + 700 * u, q.y - 90 * u, q.x + 700 * u, q.y + 190 * u], SUNFLOWER, undefined, 0.25);
  }
}
