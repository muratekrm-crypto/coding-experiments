import type { Container } from 'pixi.js';
import type { Game, GameEvent } from '../core/index.ts';
import { crewDue } from '../core/acts/doughrules.ts';
import { CREW, GIFTS } from '../core/data/text2.ts';
import { approach } from '../engine/spring.ts';
import { InkBatch } from '../render/ink.ts';
import { INK, mix, PAPER, PINK, PLUM, SUNFLOWER, TOMATO, TURQUOISE } from '../render/street/noon/colors.ts';
import { CAST, PeopleView, type Arms, type Look, type Mood, type PersonDraw, type Piece } from '../render/people.ts';
import { LANE } from '../render/scene.ts';
import { Actor } from '../render/street/moods/view.ts';
import type { Hud } from '../ui/index.ts';
import { JOINT, SCALE } from './camera.ts';
import type { Sound } from './sound.ts';
import type { Speech } from './speech.ts';
import type { Stage } from './stage.ts';

const wear = (cell: string, a: number, b: number): Piece => ({ cell, a, b });
const NAVY = mix(TURQUOISE, INK, 0.55);
const LEATHER = mix(mix(SUNFLOWER, TOMATO, 0.5), INK, 0.3);
/** Five of them, and none has a good rhythm. The first was the hundredth passenger. */
const uniform = (name: string, seed: number, o: Partial<Look>): Look => ({
  ...CAST[name]!, seed, kind: 'regular', left: null, right: null, back: null, load: null, hair: null, neck: null, hat: wear('c_driver', NAVY, SUNFLOWER), clothes: wear('w_suit', NAVY, SUNFLOWER), sleeves: NAVY, trousers: PLUM, ears: true, ...o,
});
const LOOKS: readonly Look[] = [
  uniform('uncle', 0.31, { stache: { ...CAST['uncle']!.stache! }, wide: 1.12, tall: 1.02, mouth: 'm_grin' }),
  uniform('clerk', 0.62, { stache: { ...CAST['slick']!.stache! }, wide: 0.82, tall: 1.34, clothes: wear('w_suit', TOMATO, SUNFLOWER), sleeves: TOMATO, hat: wear('c_driver', TOMATO, SUNFLOWER) }),
  uniform('granny', 0.17, { glasses: { ...CAST['granny']!.glasses! }, clothes: wear('w_suit', PINK, PAPER), sleeves: PINK, hat: wear('c_driver', PINK, PAPER), ears: false, wide: 1.05, tall: 0.86 }),
  uniform('beard', 0.88, { beard: { ...CAST['beard']!.beard! }, wide: 1.24, tall: 1.12, clothes: wear('w_suit', SUNFLOWER, INK), sleeves: SUNFLOWER, hat: wear('c_driver', SUNFLOWER, TOMATO) }),
  uniform('student', 0.44, { glasses: { ...CAST['student']!.glasses! }, wide: 0.86, tall: 0.94, clothes: wear('w_suit', TURQUOISE, PAPER), sleeves: TURQUOISE, hat: wear('c_driver', TURQUOISE, PAPER) }),
];
const SIZES = [74, 72, 68, 82, 66];
/** Seconds before their beat that they lean back for it, and that they jump. */
const WIND = 0.42;
const JUMP = 0.14;
const BACK = 0.46;

interface Man {
  actor: Actor;
  /** Where he is, in the lane, and how high above the street. */
  x: number;
  up: number;
  /** Seconds since his last shove. */
  hit: number;
  /** 0 = in the street … 1 = on the running board, holding on. */
  aboard: number;
  here: boolean;
  tilt: number;
}

/**
 * The conductors: they stand beside the door, in front of the wheels, and throw themselves against whoever is next, each in his own bad
 * rhythm. One sees it coming: they lean back for it. The core counts; in here they act.
 */
export class Crew {
  private readonly people = new PeopleView({ max: 6, boil: 0.8 });
  private readonly things = new InkBatch(null, 'crew things');
  private readonly men: Man[] = [];
  private readonly seen: PersonDraw[] = [];
  private time = 0;
  private quiet = 6;
  private new = false;
  private rested = false;
  private alone = 0;
  private readonly later: { at: number; fn: () => void }[] = [];
  /** Shoves so far: for tests. */
  shoves = 0;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly sound: Sound, private readonly speech: Speech, private game: Game) {
    // In front of the bus, behind the effects.
    stage.room.addChildAt(this.people.view, stage.room.children.length - 1);
    stage.room.addChildAt(this.things.view, stage.room.children.length - 1);
  }

  /** All that is drawn here. */
  get views(): Container[] {
    return [this.people.view, this.things.view];
  }

  reset(game: Game): void {
    this.game = game;
    this.men.length = 0;
    this.later.length = 0;
    this.quiet = 5;
    this.new = this.rested = false;
    this.muster(true);
  }

  private get count(): number {
    return this.game.belly && !this.game.city ? Math.min(LOOKS.length, this.game.state.parts['crew'] ?? 0) : 0;
  }
  private muster(now: boolean): void {
    while (this.men.length < this.count) {
      const i = this.men.length;
      this.men.push({ actor: new Actor(40 + i, LOOKS[i]!, SIZES[i]), x: now ? this.home(i) : this.stage.base(this.stage.app.visible.x, 0).x - 160, up: 0, hit: 9, aboard: 0, here: now, tilt: 0 });
    }
    this.men.length = Math.min(this.men.length, this.count);
  }

  private get rear(): number {
    const o = this.stage.crowd.opening('door')!;
    return (o.cx + this.stage.rig.x) * SCALE + JOINT;
  }
  private home(i: number): number {
    return this.rear + 104 + 118 * i;
  }

  note(e: GameEvent): void {
    if ('level' in e && e.level !== 0) return;
    if (e.type === 'gifts') this.new = true;
    else if (e.type === 'crew') this.shove(e.who, e.together);
    else if (e.type === 'phase') {
      if (e.phase === 'arrive') this.rested = false;
      if (e.phase === 'board' && this.new) {
        this.new = false;
        this.after(0.5, () => this.say(0, GIFTS.conductor, 2.4));
        this.quiet = 7;
      }
    } else if (e.type === 'relief') {
      // On their own: the first of them says so, once in a while.
      if (this.alone++ % 6 === 0) this.after(0.3, () => this.say(0, this.speech.line('alone', CREW.alone), 1.9));
    } else if (e.type === 'sack') this.after(0.8, () => {
      const { purse } = this.hud;
      this.stage.fx.fareNumber(purse.mouth.x + 150, purse.mouth.y + 70, e.coins, { size: 0.8, hold: 1.6 });
      for (let i = 0; i < 5; i++) this.sound.play('coin', { step: 2 * i, value: 0.5, x: 200, delay: 0.07 * i });
      this.say(0, this.speech.line('sack', CREW.sack), 2.8);
    });
    else if (e.type === 'mustered') {
      this.hud.bolted.hop('foghorn', 3);
      this.sound.play('horn', { mood: 'proud', x: 1500, gain: 2 });
    } else if (e.type === 'bought' && e.part === 'crew') this.after(0.5, () => this.sound.play('whistle', { mood: 'ready', x: 200 }));
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }

  private shove(who: number, together: boolean): void {
    const m = this.men[who];
    if (!m) return;
    this.shoves++;
    m.hit = 0;
    const x = this.stage.toScreen(this.rear, 0).x;
    const loud = this.quiet <= 0;
    this.sound.play('heft', { force: 0.55 + 0.08 * who, voice: !loud && this.shoves % 2 === 0, who: who % 3, x, gain: together ? -6 : -3 });
    if (who === 0 && together) this.sound.play('shout', { call: this.shoves % 2 ? 'hop' : 'heave', who: 0, x, gain: -2 });
    if (!loud || (together && who > 0)) return;
    this.quiet = 9 + 6 * ((this.shoves * 0.618) % 1);
    this.after(0.12, () => this.say(who, this.speech.line(together ? 'together' : 'crew', together ? CREW.together : CREW.shoves), 1.7));
  }
  private say(who: number, text: string, hold: number): void {
    const m = this.men[who];
    if (!m || this.speech.quiet) return;
    const s = this.stage.toScreen(m.actor.x, m.actor.y - 20);
    this.hud.say(text, s.x, s.y, { who: `crew${who}`, hold, lean: 1, head: 58 * this.stage.zoom });
    this.speech.hush(hold + 1);
  }

  /** Seconds until this one's beat, by the bar: null = not in this one or the next. */
  private due(who: number): number | null {
    const { bar, phase, period } = this.game.breath;
    const drill = this.game.state.parts['pea'] ? DRILL : undefined;
    for (const b of [bar, bar + 1]) {
      const beat = crewDue(b, who, drill);
      if (beat === null) continue;
      const left = (b + beat / 9 - bar - phase) * period;
      if (left > 0) return left;
    }
    return null;
  }

  frame(dt: number): void {
    this.time += dt;
    this.quiet -= dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
    const { stage, game, men, seen, things: b } = this;
    const { bus } = game;
    this.people.view.visible = b.view.visible = stage.dough.on && men.length + this.count > 0;
    if (!stage.dough.on) return;
    this.muster(false);
    const board = bus.phase === 'board';
    const rests = board && game.live().fill > 0.78 + 0.02 * men.length;
    const riding = bus.phase === 'pull' || bus.phase === 'ride' || (bus.phase === 'change' && stage.dough.age > 1);
    if (rests && !this.rested) {
      this.rested = true;
      if (men.length > 0 && this.quiet < 4) {
        this.quiet = 8;
        this.after(0.4, () => this.say(0, this.speech.line('rests', CREW.rests), 1.9));
      }
    }
    seen.length = 0;
    b.begin(0, 0);
    const door = stage.crowd.opening('door')!;
    const lip = stage.lane(door.cx, door.cy);
    const sill = stage.onBus(0, 0).y - 118 * stage.rig.bus.unit * SCALE;
    men.forEach((m, i) => {
      m.hit += dt;
      m.aboard = approach(m.aboard, riding ? 1 : 0, 0.07, dt);
      const home = this.home(i);
      const due = board && !rests && bus.scream === null ? this.due(i) : null;
      const wind = due !== null && due < WIND && due > JUMP ? 1 - (due - JUMP) / (WIND - JUMP) : 0;
      const jump = due !== null && due <= JUMP ? 1 - due / JUMP : m.hit < 0.13 ? 1 : m.hit < BACK ? 1 - (m.hit - 0.13) / (BACK - 0.13) : 0;
      const out = m.hit >= 0.13 && m.hit < BACK;
      if (!m.here) {
        // The new one comes running, past the whole queue.
        m.x += Math.min(900 * dt, Math.max(0, home - m.x));
        if (home - m.x < 4) m.here = true;
      } else m.x = home;
      const to = lip.x - 70 - 20 * (i % 3);
      const ease = out ? jump * jump * (3 - 2 * jump) : jump * jump;
      const x = m.x + (to - m.x) * ease + 20 * wind * wind;
      const run = !m.here;
      const step = run ? Math.abs(Math.sin(this.time * 16)) : 0;
      const arc = out ? 46 * Math.sin(jump * Math.PI) + 34 * jump : 74 * ease;
      const breathe = 2 * Math.sin(this.time * 2.6 + i);
      const y = LANE - 4 + 7 * (i % 2) + (sill - LANE + 8) * m.aboard - arc - 14 * step;
      const burst = bus.phase === 'burst';
      const want = burst ? 0.3 * Math.sin(this.time * 14 + i) : m.aboard > 0.5 ? -0.16 + 0.05 * Math.sin(this.time * 5 + i) : run ? 0.16 : wind > 0 ? -0.34 * wind : jump > 0 ? (out ? 0.1 : 0.42 * jump + 0.2) : rests ? -0.05 : 0.03 * Math.sin(this.time * 1.7 + i * 2);
      m.tilt = approach(m.tilt, want, jump > 0 && !out ? 0.016 : 0.05, dt);
      // With a cord of his own the first of them looks at his watch: soon the bus is his.
      const looks = i === 0 && board && wind === 0 && jump === 0 && this.soon > 0;
      const mood: Mood = burst ? 'shocked' : wind > 0 ? 'hold' : jump > 0 && !out ? 'crushed' : rests ? 'exhale' : bus.scream !== null ? 'shocked' : 'waiting';
      const arms: Arms = burst || bus.scream !== null ? 'flail' : m.aboard > 0.5 ? 'hang' : jump > 0.1 || wind > 0.3 ? 'reach' : rests ? 'hips' : i % 2 ? 'hips' : 'auto';
      const guest = stage.crowd.guest;
      const face = SIZES[i]!;
      if (looks) m.tilt = approach(m.tilt, 0.12, 0.05, dt);
      seen.push(m.actor.at(x, y, { mood, arms: looks ? 'reach' : arms, tilt: m.tilt, lookAt: looks ? { x: x + 0.9 * face, y: y - 0.2 * face } : jump > 0 || wind > 0 ? lip : guest && board ? stage.lane(guest.bean.x, guest.bean.y) : lip }));
      this.bag(b, m, i, breathe, wind, jump > 0 && !out);
      if (looks) this.watch(b, m);
      if (wind > 0.02 && wind < 0.3 && dt > 0 && i === 0) stage.fx.dust(x + 20, LANE, 0.2, 0.25);
    });
    b.end(this.time);
    this.people.update(seen, dt);
  }

  /** 0..1: how soon the conductors take over by themselves. 0 = not for a while. */
  private get soon(): number {
    const left = this.game.belly?.relief ?? null;
    return left === null || left > 9 || this.game.inside?.resting ? 0 : 1 - left / 9;
  }
  /** Large, golden, on a chain, and it ticks: the hand goes round once in the last seconds. */
  private watch(b: InkBatch, m: Man): void {
    const r = SIZES[0]!;
    const tick = Math.floor(this.time * 2) % 2 ? 1 : -1;
    const [x, y] = [m.actor.x + 1.02 * r, m.actor.y - 0.42 * r + 1.4 * tick];
    b.ribbon([m.actor.x + 0.2 * r, m.actor.y + 0.5 * r, x - 6, y + 40, x, y + 24], 5, INK);
    b.ribbon([m.actor.x + 0.2 * r, m.actor.y + 0.5 * r, x - 6, y + 40, x, y + 24], 2, SUNFLOWER);
    b.disc(x, y - 27, 8, INK);
    b.disc(x, y - 27, 4.4, SUNFLOWER);
    b.disc(x, y, 28, INK);
    b.disc(x, y, 23, SUNFLOWER, 0, 0.2);
    b.disc(x, y, 17.5, PAPER);
    // What is left is red.
    const a = -Math.PI / 2 + this.soon * Math.PI * 2;
    const slice: number[] = [x, y];
    for (let i = 0; i <= 14; i++) {
      const q = a + (1.5 * Math.PI - a) * (i / 14);
      slice.push(x + 15.5 * Math.cos(q), y + 15.5 * Math.sin(q));
    }
    b.area(slice, TOMATO);
    b.ribbon([x, y, x + 15 * Math.cos(a), y + 15 * Math.sin(a)], [5, 2.4], INK);
    b.disc(x, y, 3.4, INK);
    if (this.soon > 0.6 && tick > 0) for (const k of [-1, 1]) b.ribbon([x + k * 34, y - 12, x + k * 44, y - 20], [5, 2], INK);
  }

  /** A bag for the tickets, and the whistle. */
  private bag(b: InkBatch, m: Man, i: number, breathe: number, wind: number, hits: boolean): void {
    const r = SIZES[i]!;
    const [c, s] = [Math.cos(m.tilt), Math.sin(m.tilt)];
    const at = (x: number, y: number): [number, number] => [m.actor.x + (x * c - y * s) * r, m.actor.y + (x * s + y * c) * r];
    const swing = 0.12 * Math.sin(this.time * 3 + i) + 0.4 * wind + (hits ? -0.5 : 0);
    const [ax, ay] = at(-0.5, 0.28);
    const [bx, by] = at(0.05, 0.66);
    const [dx, dy] = at(0.62 + 0.2 * swing, 0.9 + 0.01 * breathe);
    b.ribbon([ax, ay, bx, by, dx, dy], 8, INK);
    b.ribbon([ax, ay, bx, by, dx, dy], 3.6, LEATHER);
    const w = 17;
    b.area([dx - w - 3, dy - 5, dx + w + 3, dy - 5, dx + w + 5, dy + 25, dx - w - 5, dy + 25], INK);
    b.area([dx - w, dy - 1, dx + w, dy - 1, dx + w + 1, dy + 21, dx - w - 1, dy + 21], LEATHER);
    b.ribbon([dx - w, dy + 9, dx + w, dy + 9], 3, INK);
    // The roll of tickets hangs out, a little longer on each of them.
    const n = 3 + i;
    const strip: number[] = [];
    for (let j = 0; j <= n; j++) strip.push(dx + 8 + 5 * Math.sin(j * 0.9 + this.time * 4) * (j / n), dy + 18 + j * 9);
    b.ribbon(strip, 13, INK);
    b.ribbon(strip, 8.5, PAPER);
    if (!this.game.state.parts['pea'] || i > 0) return;
    const [mx, my] = at(0.18, 0.2);
    b.disc(mx + 8, my, 9, INK);
    b.disc(mx + 8, my, 5.6, SUNFLOWER);
    b.ribbon([mx - 6, my - 4, mx + 6, my - 5], 9, INK);
    b.ribbon([mx - 5, my - 4, mx + 6, my - 5], 4.6, SUNFLOWER);
  }

  state(): Record<string, unknown> {
    return { men: this.men.length, shoves: this.shoves, at: this.men.map((m) => Math.round(this.stage.toScreen(m.actor.x, 0).x)) };
  }
}

/** With the pea in the whistle all of them go at once: as in `act2.ts`. */
const DRILL = { type: 'drill', every: 2, quality: 0.9 } as const;
