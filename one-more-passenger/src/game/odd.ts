import { Container } from 'pixi.js';
import type { Command, Game, GameEvent, Glance, Refusal } from '../core/index.ts';
import { approach, Spring } from '../engine/spring.ts';
import { InkBatch } from '../render/ink.ts';
import { INK, mix, PAPER, PLUM, SUNFLOWER, TURQUOISE } from '../render/street/noon/colors.ts';
import { nameWidth } from '../render/street/moods/art.ts';
import { LOST } from '../render/street/moods/inside.ts';
import { figures, type MoodView } from '../render/street/moods/view.ts';
import type { Hud } from '../ui/index.ts';
import { clamp01, lerp, outBack, ramp } from '../ui/kit.ts';
import { short } from '../ui/model.ts';
import { SCALE } from './camera.ts';
import type { Sound } from './sound.ts';
import type { InteriorView } from '../render/interior/index.ts';
import type { Spot, Stage } from './stage.ts';

const NIGHT = mix(PLUM, INK, 0.72);
/** Turquoise and yellow are all the green that this poster has. */
const CAT = mix(TURQUOISE, SUNFLOWER, 0.55);

/**
 * The odd stops of the street inside: something lies in the door, the cat lies in one of them, or nobody sees anything. What there is to win hangs
 * beside the cord. The pictures are on the sheet of the stops outside (`render/street/moods/inside.ts`).
 */
export class Odd {
  /** On the sill, over the crowd. */
  private readonly things: InkBatch;
  /** Darkness, over the whole room, and all the eyes in it. In units of the picture. */
  private readonly night = new InkBatch(null, 'odd night');
  /** Name and pot, over everything. */
  private readonly over: InkBatch;
  private readonly signs = new Container({ label: 'odd signs' });
  private time = 0;
  private name: { id: string; t: number; hold: number; wide: number } | null = null;
  private readonly pot = { n: 0, shown: 0, there: 0, hop: 9, lit: false };
  private flight: { t: number; n: number; from: Spot } | null = null;
  /** What lies there: which one, since when, and how it is leaving. */
  private lost: { pic: (typeof LOST)[number]; t: number; goes: 'found' | 'trips' | null; from: Spot } | null = null;
  private readonly cat = { at: '', x: new Spring(0, { freq: 2.4, damping: 0.8 }), y: new Spring(0, { freq: 2.4, damping: 0.8 }), awake: 0, there: 0, purr: 9 };
  private dark = 0;
  private flash = 0;
  private hot = false;

  constructor(private readonly stage: Stage<InteriorView>, private readonly hud: Hud, private readonly sound: Sound, private readonly sheet: MoodView, private readonly give: (c: Command) => Refusal | null, private game: Game) {
    this.things = sheet.batch('odd things');
    this.over = sheet.batch('odd over', 0.4);
    stage.room.addChildAt(this.things.view, stage.room.children.length - 1);
    stage.street.view.addChild(this.night.view);
    this.signs.addChild(this.over.view);
    stage.fx.over.addChildAt(this.signs, 0);
    this.night.boil = 0.3;
  }

  reset(game: Game): void {
    this.game = game;
    this.name = this.flight = this.lost = null;
    this.pot.there = this.pot.n = this.pot.shown = 0;
    this.cat.there = 0;
    this.cat.at = '';
    this.dark = 0;
    // Whoever comes back out of the drawer finds it lying there.
    if (game.mood?.pick) this.drop(0);
  }
  private get glance(): Glance | null {
    return this.game.bus.phase === 'board' ? this.game.mood : null;
  }

  private drop(n: number): void {
    this.lost = { pic: LOST[(this.game.bus.place + n) % LOST.length]!, t: 0, goes: null, from: this.sill('door') };
  }
  /** Where one lies in an opening, in the lane. */
  private sill(id: string): Spot {
    const { crowd } = this.stage;
    const o = crowd.opening(id) ?? crowd.opening('door')!;
    const l = this.stage.lane(o.cx, o.cy);
    const half = (o.gap / 2) * SCALE;
    // A door has its sill below, a hatch is all sill.
    return Math.abs(o.nx) > 0.6 ? { x: l.x + o.nx * 34, y: l.y + half * 0.92 } : { x: l.x, y: l.y - 4 };
  }

  note(e: GameEvent): void {
    const { stage, sound } = this;
    if (e.type === 'phase') {
      const id = this.game.bus.trip.mood;
      if (e.phase === 'arrive' && id) {
        const def = this.game.book.moods.get(id);
        if (def?.name) this.name = { id, t: 0, hold: (this.game.state.moods.seen[id] ?? 0) < 3 ? 3.4 : 1.9, wide: nameWidth(def) };
        if (id === 'cats-door' || id === 'night-cat') sound.play('meow', { x: 420, delay: 0.5 });
        if (id === 'blackout' || id === 'night-cat') sound.play('press', { x: 900, down: false, delay: 0.35 });
      }
      if (e.phase !== 'board') this.lost = null;
      return;
    }
    if (e.type === 'moodOver') {
      if (e.won > 0) this.flight = { t: 0, n: e.won, from: this.at() };
      return;
    }
    if (e.type !== 'antic') return;
    const { fx } = stage;
    const at = stage.places().door.x + 90;
    switch (e.what) {
      case 'drops':
        this.drop(e.n);
        sound.play('rivet', { x: at, gain: 1 });
        sound.play('step', { x: at, delay: 0.08 });
        break;
      case 'found':
        if (this.lost) Object.assign(this.lost, { goes: 'found', t: 0, from: this.sill('door') });
        this.pot.hop = 0;
        sound.play('coin', { step: 3 + Math.round(e.n * 10), value: 0.6, x: at, gain: -2 });
        break;
      case 'trips': {
        if (this.lost) Object.assign(this.lost, { goes: 'trips', t: 0, from: this.sill('door') });
        const l = this.sill('door');
        fx.pop(l.x, l.y - 30, 'dull', { angle: Math.PI, size: 1.2 });
        stage.shake.add(0.16);
        stage.rig.sway.kick(220);
        sound.play('ay', { x: at });
        break;
      }
      case 'lies':
        this.cat.at = this.game.live().openings[e.n] ?? 'door';
        this.cat.purr = 9;
        if (this.cat.there > 0.5) this.cat.y.kick(-900);
        break;
      case 'wakes': {
        this.cat.awake = 0.9;
        const l = this.sill(this.cat.at);
        fx.pop(l.x, l.y - 50, 'dull', { angle: -2.3, size: 1.2 });
        sound.play('meow', { x: at, gain: 4 });
        sound.play('ay', { x: at + 60, delay: 0.1 });
        stage.shake.add(0.12);
        break;
      }
      case 'purrs':
        this.cat.purr = 0;
        this.pot.hop = 0;
        sound.play('coin', { step: 2 + Math.round(e.n * 10), value: 0.4, x: at, gain: -5, delay: 0.1 });
        break;
      case 'light':
        this.flash = 1;
        this.pot.hop = 0;
        sound.play('press', { x: 900 });
        sound.play('coin', { step: 3 + Math.round(e.n * 10), value: 0.5, x: at, gain: -3, delay: 0.12 });
        break;
      default:
    }
  }

  // ---------------------------------------------------------------------------------------------------------------------- touch

  /** Is there something under the pointer that wants to be picked up? */
  move(x: number, y: number): boolean {
    this.hot = false;
    if (!this.glance?.pick || this.game.bus.hand || !this.lost || this.lost.goes) return false;
    const l = this.sill('door');
    const s = this.stage.toScreen(l.x, l.y - 50);
    this.hot = Math.hypot(x - s.x, y - s.y) < 100 * this.stage.zoom;
    return this.hot;
  }
  pick(): boolean {
    return !!this.glance?.pick && this.give({ type: 'use', part: this.game.bus.trip.mood! }) === null;
  }

  // ----------------------------------------------------------------------------------------------------------------------- time

  frame(dt: number, own: boolean): void {
    this.time += dt;
    const g = this.glance;
    const { stage, things: b, time: t } = this;
    const { pic } = this.sheet;
    b.view.visible = this.lost !== null || this.cat.there > 0.01 || !!g?.taken;
    if (b.view.visible) {
      b.begin(0, 0);
      this.lying(b, dt, pic, own);
      this.sleeping(b, dt, g, pic);
      b.end(t);
    }
    this.lights(dt, g);
    this.signs.visible = own;
    if (!own) return;
    const { over } = this;
    over.begin();
    this.purse(dt, g);
    this.board(dt);
    if (g?.pick && this.lost && !this.lost.goes) this.tag();
    over.end(t);
  }

  private lying(b: InkBatch, dt: number, pics: MoodView['pic'], own: boolean): void {
    const l = this.lost;
    if (!l) return;
    l.t += dt;
    const p = this.sill('door');
    const pic = pics[l.pic]!;
    const time = this.time;
    if (l.goes === null) {
      // It falls out of somebody, and then it lies there and wants to be seen.
      const u = Math.min(1, l.t / 0.3);
      const hop = Math.abs(Math.sin(l.t * 9)) * 60 * Math.exp(-l.t * 5);
      const wag = l.t > 0.8 ? 0.09 * Math.sin(time * 9) * Math.max(0, Math.sin(time * 1.9)) : 0;
      const k = (this.hot ? 1.18 : 1) * (1 + 0.05 * Math.sin(time * 5));
      b.pic(pic, { x: p.x - 26, y: p.y - 150 * (1 - u * u) - hop, rot: 0.9 * (1 - u) + wag, sx: k });
      if (own && Math.floor(time * 2.2) !== Math.floor((time - dt) * 2.2)) {
        const s = this.stage.toScreen(p.x - 26, p.y - 56);
        this.stage.fx.sparkle(s.x + 40 * Math.sin(time * 7), s.y, 34);
      }
      return;
    }
    const u = l.t / 0.55;
    if (u >= 1) return void (this.lost = null);
    if (l.goes === 'found') b.pic(pic, { x: l.from.x - 26 - 120 * u, y: l.from.y - 260 * Math.sin(u * 2.2), rot: -3 * u, sx: 1 - 0.6 * u });
    else b.pic(pic, { x: l.from.x - 26 - 420 * u, y: l.from.y - 330 * Math.sin(u * Math.PI) + 180 * u, rot: 9 * u, sx: 1 });
  }

  private sleeping(b: InkBatch, dt: number, g: Glance | null, pics: MoodView['pic']): void {
    const { cat, time } = this;
    const here = g?.taken !== undefined;
    if (here) {
      const fresh = cat.there < 0.01;
      cat.at = g.taken!;
      const p = this.sill(cat.at);
      [cat.x.target, cat.y.target] = [p.x, p.y];
      if (fresh) [cat.x.value, cat.y.value] = [p.x - 200, p.y - 160];
    }
    cat.there = approach(cat.there, here ? 1 : 0, 0.07, dt);
    if (cat.there <= 0.01) return;
    cat.x.step(dt);
    cat.y.step(dt);
    cat.awake -= dt;
    cat.purr += dt;
    // From one door to the other she jumps, and lies down as if nothing had happened.
    const jumps = Math.hypot(cat.x.velocity, cat.y.velocity) > 260;
    const up = cat.awake > 0 || jumps;
    const air = 0.03 * Math.sin(time * 2.1);
    const purr = cat.purr < 0.7 ? 1.6 * Math.sin(time * 90) : 0;
    const k = 0.92 * cat.there;
    b.pic(pics[up ? 'cat_wakes' : 'cat_sleeps']!, { x: cat.x.value + purr, y: cat.y.value + 2, rot: jumps ? 0.2 * Math.sign(cat.x.velocity) : 0, sx: k * (1 - air * 0.4), sy: k * (1 + (up ? 0 : air)) });
    if (!up) for (let i = 0; i < 3; i++) {
      const u = (time * 0.42 + i / 3) % 1;
      b.pic(pics['zed']!, { x: cat.x.value + 76 + 40 * u + 8 * Math.sin(u * 9), y: cat.y.value - 96 - 90 * u, rot: 0.2 * Math.sin(u * 7), sx: (0.4 + 0.6 * u) * Math.min(1, 4 * (1 - u)) * k });
    }
    if (cat.purr < 0.9) for (let i = 0; i < 3; i++) {
      const u = clamp01((cat.purr - 0.1 * i) / 0.7);
      if (u > 0 && u < 1) b.pic(pics['heart']!, { x: cat.x.value - 40 + 40 * i, y: cat.y.value - 90 - 130 * u, rot: 0.4 * (i - 1), sx: outBack(Math.min(1, u * 4)) * (1 - u * u) });
    }
  }

  /** Everything is dark but the eyes, and the lips of the doors when they breathe out. */
  private lights(dt: number, g: Glance | null): void {
    const { stage, night: b, time } = this;
    const want = g?.dark ? 1 : 0;
    this.dark = approach(this.dark, want, want ? 0.09 : 0.03, dt);
    this.flash = Math.max(0, this.flash - dt * 3);
    b.view.visible = this.dark > 0.01;
    if (!b.view.visible) return;
    const { zoom } = stage;
    const v = stage.app.visible;
    b.begin(0, 0);
    // An old bulb does not go out at once.
    const k = this.dark * (want && this.dark > 0.5 && this.dark < 0.93 && Math.sin(time * 71) > 0.3 ? 0.4 : 1);
    b.area([v.x - 400, v.y - 400, v.x + v.width + 400, v.y - 400, v.x + v.width + 400, v.y + v.height + 400, v.x - 400, v.y + v.height + 400], NIGHT, undefined, 0.93 * k);
    const { crowd, rig } = stage;
    const see = (x: number, y: number): Spot => {
      const l = stage.lane(x, y);
      return stage.toPicture(l.x, l.y);
    };
    if (stage.glow > 0.05) for (const o of crowd.world.container!.openings) {
      const h = o.gap / 2;
      const [tx, ty] = [-o.ny, o.nx];
      const out: number[] = [];
      for (let i = -4; i <= 4; i++) {
        const u = i / 4;
        const p = see(o.cx + tx * h * u + o.nx * (18 + 26 * (1 - u * u)), o.cy + ty * h * u + o.ny * (18 + 26 * (1 - u * u)));
        out.push(p.x, p.y);
      }
      b.ribbon(out, 14 * zoom * stage.glow * k, SUNFLOWER);
    }
    const eyes = (x: number, y: number, r: number, id: number, wide: number): void => {
      const shut = Math.sin(time * 0.9 + id * 2.7) > 0.985 ? 0.12 : 1;
      const [lx, ly] = [0.32 * Math.sin(time * 0.7 + id), 0.16 * Math.cos(time * 0.9 + id)];
      for (const s of [-1, 1]) {
        const ex = x + s * r * 1.08;
        const oval: number[] = [];
        for (let i = 0; i < 12; i++) oval.push(ex + Math.cos((i / 12) * 6.283) * r * wide, y + Math.sin((i / 12) * 6.283) * r * 1.16 * wide * shut);
        b.area(oval, PAPER, undefined, k);
        if (shut > 0.5) b.disc(ex + lx * r, y + ly * r, r * 0.42 * k, INK);
      }
    };
    for (const p of crowd.people.values()) {
      const { x, y, a } = p.bean;
      if (p.role === 'loose') continue;
      const s = p.role === 'aboard' ? see(x, y - a * 0.26) : ((q) => stage.toPicture(q.x, q.y))(stage.toLane({ x: x + rig.streetBox.x, y: y - a * 0.26 }));
      eyes(s.x, s.y, a * 0.24 * SCALE * zoom, p.id, p.role === 'hand' || p.bean.squeeze > 0.3 ? 1.22 : 1);
    }
    const d = rig.bus.spot('cab.window');
    const l = stage.onBus(d.x + 4, d.y - 6);
    const s = stage.toPicture(l.x, l.y);
    eyes(s.x, s.y, 13 * SCALE * zoom, 5, 1);
    if (this.cat.there > 0.05) this.green(b, zoom, k);
    b.end(time);
  }

  /** The cat in the dark: one sees the two of them, and they see everybody. */
  private green(b: InkBatch, zoom: number, k: number): void {
    const { cat, stage, time } = this;
    const at = stage.toPicture(cat.x.value, cat.y.value - 40);
    const shut = Math.sin(time * 1.3) > 0.97 ? 0.1 : 1;
    for (const d of [-1, 1]) {
      const [x, y] = [at.x + d * 21 * zoom, at.y];
      const eye = (r: number): number[] => Array.from({ length: 24 }, (_, i) => (i % 2 ? y + Math.sin(((i - 1) / 24) * 6.283) * r * 0.82 * shut * zoom : x + Math.cos((i / 24) * 6.283) * r * zoom));
      b.area(eye(19), CAT, undefined, 0.35 * k);
      b.area(eye(14), CAT, undefined, k);
      if (shut === 1) b.ribbon([x, y - 9 * zoom, x, y, x, y + 9 * zoom], [0.5, 2.8 * zoom, 0.5], INK);
    }
  }

  // ----------------------------------------------------------------------------------------------------------------------- signs

  /** The pot hangs below the number, beside the cord. */
  private at(): Spot {
    const { hud } = this;
    const s = hud.scale;
    return { x: hud.cord.at.x - 210 * s, y: hud.cord.at.y + 330 * s };
  }
  private purse(dt: number, g: Glance | null): void {
    const { pot: p, hud } = this;
    const s = hud.scale;
    const n = g ? g.pot || (g.prize ?? 0) || (g.stake ?? 0) * 0.3 : 0;
    if (g) {
      if (n > p.n * 1.001) p.hop = 0;
      p.lit = g.pot > 0;
      p.n = n;
    }
    p.hop += dt;
    p.shown = Math.abs(p.shown - p.n) < 1 ? p.n : lerp(p.shown, p.n, 1 - Math.pow(2, -dt / 0.05));
    p.there = clamp01(p.there + (g && n > 0 ? dt / 0.16 : -dt / 0.12));
    const at = this.at();
    if (p.there > 0) hud.keepOff.push({ x: at.x - 80 * s, y: at.y - 90 * s, width: 160 * s, height: 160 * s });
    if (p.there > 0 && !this.flight) {
      const hop = p.hop < 0.4 ? Math.sin((p.hop / 0.4) * Math.PI) : 0;
      this.gold(at.x, at.y + 5 * Math.sin(this.time * 2.2) * s - 14 * hop * s, (outBack(p.there) + 0.22 * hop) * s, Math.round(p.shown), 0.04 * Math.sin(this.time * 1.7) + 0.12 * hop, p.lit);
    }
    const f = this.flight;
    if (!f) return;
    f.t += dt;
    const { mouth } = hud.purse;
    const u = clamp01((f.t - 0.22) / 0.5);
    const e = u * u * (3 - 2 * u);
    const [x, y] = [lerp(f.from.x, mouth.x, e), lerp(f.from.y, mouth.y, e) - 200 * Math.sin(u * Math.PI) * s];
    this.gold(x, y, (1.25 - 0.55 * e) * s, f.n, 0.6 * Math.sin(u * Math.PI), true);
    if (f.t < 0.74) return;
    this.stage.fx.sparkle(mouth.x, mouth.y, 110 * s);
    this.sound.play('purchase', { x: mouth.x });
    this.flight = null;
    p.there = 0;
  }
  private gold(x: number, y: number, k: number, n: number, rot: number, lit: boolean): void {
    const { over, sheet: { pic } } = this;
    over.pic(pic[lit ? 'pot' : 'pot_dim']!, { x, y, rot, sx: k });
    figures(over, pic, short(n), x - 20 * Math.sin(rot) * k, y + 31 * k, (n > 9999 ? 36 : 44) * k, rot);
  }

  /** The key for whoever has no hand free for the mouse. */
  private tag(): void {
    const l = this.sill('door');
    const p = this.stage.toScreen(l.x - 26, l.y - 150);
    const k = this.hud.scale * (1.4 + 0.1 * Math.sin(this.time * 6));
    const { over } = this;
    const y = p.y - 8 * Math.abs(Math.sin(this.time * 4.4)) * k;
    // An arrow that hops over it.
    over.area([p.x - 34 * k, y - 30 * k, p.x + 34 * k, y - 30 * k, p.x, y + 16 * k], INK);
    over.area([p.x - 21 * k, y - 23 * k, p.x + 21 * k, y - 23 * k, p.x, y + 5 * k], SUNFLOWER);
  }

  /** The name drops in from above, between the number and the boards of the other buses, or over the bus. */
  private board(dt: number): void {
    const { name, hud, stage } = this;
    if (!name) return;
    const t = (name.t += dt);
    const s = hud.scale;
    const v = stage.app.visible;
    const y = v.y + (292 - 420 * (1 - outBack(t / 0.32, 1.2)) - 500 * ramp(t, name.hold, name.hold + 0.35)) * s;
    const k = 0.92 * s;
    const x = v.x + v.width * 0.56;
    this.over.pic(this.sheet.pic[`name_${name.id}`]!, { x, y, rot: 0.09 * Math.exp(-t * 2.4) * Math.sin(t * 11), sx: k });
    if (t < name.hold) hud.keepOff.push({ x: x - (name.wide / 2 + 14) * k, y: v.y, width: (name.wide + 28) * k, height: 430 * s });
    if (t > name.hold + 0.45) this.name = null;
  }

  state(): Record<string, unknown> {
    const l = this.sill('door');
    return { mood: this.game.bus.trip.mood, pick: this.glance?.pick ?? null, at: this.stage.toScreen(l.x - 20, l.y - 50), taken: this.glance?.taken ?? null, dark: Math.round(this.dark * 100) / 100, pot: this.pot.n };
  }
}
