import { Container } from 'pixi.js';
import { DISTRICTS } from '../../core/data/act4.ts';
import { GUEST_SIGN, NIGHT } from '../../core/data/night.ts';
import type { NightGlance } from '../../core/index.ts';
import type { GameApp } from '../../engine/app.ts';
import { approach, Spring } from '../../engine/spring.ts';
import type { GiantKind } from '../../render/giants/index.ts';
import { InkBatch, printShop, rrect } from '../../render/ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO } from '../../render/palette.ts';
import { clamp01, hash, outBack, type Rect, smooth } from '../kit.ts';
import { type PrintBox, Prints, widthOf, wrap } from '../prints.ts';
import { CARD, CREAM, DIM, FIGURE, NAVY, paintNight, PLATE, RUNNERS, TICKET, type NightArt } from './art.ts';

/** For the ear. `cards` = they come in; `pick`; `light` = another one; `wish`, `lost`: a wish; `home` = one of them runs. */
export type NightSays = 'cards' | 'light' | 'pick' | 'wish' | 'lost';
export interface NightCalls {
  go(district: string): void;
  sound(what: NightSays, n?: number): void;
}
/** What it has to know besides the night itself. */
export interface NightFrame {
  /** Which night this is, by its number. */
  number: number;
  /** Size of all signs, as the Hud has it. */
  scale: number;
  /** Seconds left to choose. null = there is nothing to choose now. */
  choosing: number | null;
  /** What has been chosen. */
  next: string | null;
  /** Who is at the door. null = nobody, or one cannot see them. */
  who: string | null;
  /** Nothing of it hangs in the picture now. */
  hidden: boolean;
  /** The bus is on its way: nobody has got off yet. */
  riding: boolean;
}

const HOURS = NIGHT.hours;
/** Who lives there. The wedding of the city is `wedding-hall` in the rules. */
const KIND: Readonly<Record<string, string>> = Object.fromEntries(DISTRICTS.map((d) => [d.id, (d.kind as string) === 'wedding-hall' ? 'wedding' : d.kind]));
/** Seconds: a card comes, and goes; whoever chooses at once has to have seen them first. */
const COME = 0.42;
const DEAF = 0.22;
/** First the fares rain into the purse, and one sees them do it. */
const FARES = 1.75;

interface Runner {
  t: number;
  x: number;
  y: number;
  land: number;
  speed: number;
  size: number;
  who: number;
}

/**
 * What hangs in the picture at night: the clock with the takings, where by day the plate says who is still outside; three wishes on tickets; at a junction
 * three cards instead of the map; under the clock who is at the door and who has come along; and those who get off and run home.
 *
 * As for the map: `down`, `move` and `key` come first here while the cards hang there, and true means that it was for them.
 */
export class NightHud {
  readonly view = new Container({ label: 'night', eventMode: 'none' });
  /** Those who run home: before the street, behind all signs. */
  readonly street = new Container({ label: 'homeward', eventMode: 'none' });
  private readonly art: NightArt;
  private readonly jobs: (() => void)[];
  private readonly steps: number;
  private done = false;
  private readonly prints = new Prints();
  private readonly low: InkBatch;
  private readonly giants: InkBatch;
  private readonly words: InkBatch;
  private readonly top: InkBatch;
  private readonly run: InkBatch;

  private time = 0;
  private night: NightGlance | null = null;
  private frame: NightFrame = { number: 1, scale: 1, choosing: null, next: null, who: null, hidden: true, riding: false };
  private score = 0;
  private home = 0;
  /** So many are home. The rules count whoever is aboard as soon as the bus has pulled away; here they have to get off first. */
  private safe = 0;
  private readonly bump = new Spring(0, { freq: 5, damping: 0.35 });
  private readonly ring = new Spring(0, { freq: 7, damping: 0.18 });
  private readonly wishes = [0, 1, 2].map(() => ({ hop: new Spring(0, { freq: 5, damping: 0.3 }), stamp: 0, now: -1, state: 'open' }));
  private shown = 0;
  /** The cards: what they say stays until they have gone. */
  private offers: NightGlance['offers'] = [];
  private cards = 0;
  private open = false;
  private since = 0;
  /** Seconds since there was something to choose. */
  private road = 0;
  private focus = 0;
  private picked: number | null = null;
  private readonly lift = [0, 0, 0];
  /** The sign under the clock. */
  private sign = '';
  private signed = 0;
  private readonly runners: Runner[] = [];
  private waiting: { at: number; r: Runner }[] = [];

  constructor(private readonly app: GameApp, private readonly calls: NightCalls) {
    const { made, jobs } = printShop.apart(() => paintNight());
    this.art = made;
    this.jobs = jobs;
    this.steps = jobs.length;
    const batch = (from: ConstructorParameters<typeof InkBatch>[0], name: string, home = this.view): InkBatch => {
      const b = new InkBatch(from, `night ${name}`);
      b.boil = 0;
      home.addChild(b.view);
      return b;
    };
    this.low = batch(made.source, 'signs');
    this.giants = batch(made.giants, 'giants');
    this.words = batch(this.prints.source, 'words');
    this.top = batch(made.source, 'top');
    this.run = batch(made.source, 'homeward', this.street);
    this.run.boil = 0.3;
  }
  destroy(): void {
    for (const b of [this.low, this.giants, this.words, this.top, this.run]) b.destroy();
    this.prints.destroy();
    this.art.destroy();
    this.view.destroy({ children: true });
    this.street.destroy({ children: true });
  }
  /** Behind the shutter: paint for so many milliseconds. Returns how much is done, 0..1. */
  paint(ms: number): number {
    if (this.done) return 1;
    const till = performance.now() + ms;
    while (this.jobs.length > 0 && performance.now() < till) this.jobs.shift()!();
    this.done = this.jobs.length === 0;
    if (this.done) for (const s of [this.art.source, this.art.giants]) s.update();
    return this.done ? 1 : 1 - this.jobs.length / this.steps;
  }

  /** Another night, or this one again. */
  reset(): void {
    this.night = null;
    this.view.visible = this.street.visible = false;
    this.open = false;
    this.cards = this.shown = this.signed = 0;
    this.sign = '';
    this.runners.length = 0;
    this.waiting = [];
    for (const w of this.wishes) Object.assign(w, { stamp: 0, now: -1, state: 'open' });
  }

  // ------------------------------------------------------------------------------------------------------------- what happens

  /** So many get off, at this place of the screen: some of them can be seen. */
  homeward(people: number, x: number, y: number, ground: number): void {
    const n = Math.max(3, Math.min(30, Math.round(Math.sqrt(people) / 4)));
    for (let i = 0; i < n; i++) {
      const h = hash(i * 3.1 + people);
      this.waiting.push({
        at: this.time + 0.05 + (i / n) * 1.1,
        r: { t: 0, x: x + 60 * h, y: y - 40 * hash(i + 0.4), land: ground + 34 * hash(i * 1.7 + 5), speed: 760 + 420 * hash(i * 2.3), size: 0.78 + 0.3 * hash(i * 5.9), who: i % RUNNERS },
      });
    }
  }
  hour(): void {
    this.ring.kick(26);
  }
  wish(index: number, granted: boolean): void {
    const w = this.wishes[index];
    if (!w) return;
    w.hop.kick(granted ? 24 : -14);
    this.calls.sound(granted ? 'wish' : 'lost', index);
  }

  // ------------------------------------------------------------------------------------------------------------------- input

  /** The cards hang there and want an answer. */
  get isOpen(): boolean {
    return this.open;
  }
  private spot(i: number): Rect {
    const v = this.app.visible;
    const n = this.offers.length;
    const k = this.size;
    const step = (CARD.w + 34) * k;
    return { x: v.x + v.width / 2 + (i - (n - 1) / 2) * step - (CARD.w * k) / 2, y: v.y + v.height * 0.5 - (CARD.h * k) / 2, width: CARD.w * k, height: CARD.h * k };
  }
  private get size(): number {
    const v = this.app.visible;
    return Math.min(1.12, (v.width - 60) / (3 * (CARD.w + 34)));
  }
  private over(x: number, y: number): number | null {
    for (let i = 0; i < this.offers.length; i++) {
      const r = this.spot(i);
      if (x >= r.x - 8 && x <= r.x + r.width + 8 && y >= r.y - 60 && y <= r.y + r.height + 8) return i;
    }
    return null;
  }
  private light(i: number): void {
    if (i === this.focus) return;
    this.focus = i;
    this.calls.sound('light', i);
  }
  private pick(i: number): void {
    const o = this.offers[i];
    if (!o || this.picked !== null || this.since < DEAF) return;
    this.focus = this.picked = i;
    this.calls.sound('pick', i);
    this.calls.go(o.district);
  }
  move(x: number, y: number): boolean {
    if (!this.open) return false;
    const i = this.over(x, y);
    if (i !== null && this.picked === null) this.light(i);
    return i !== null;
  }
  down(x: number, y: number): boolean {
    if (!this.open) return false;
    const i = this.over(x, y);
    if (i !== null) this.pick(i);
    return i !== null;
  }
  key(code: string): boolean {
    if (!this.open) return false;
    const n = this.offers.length;
    if (code === 'ArrowRight' || code === 'ArrowDown') this.light(Math.min(n - 1, this.focus + 1));
    else if (code === 'ArrowLeft' || code === 'ArrowUp') this.light(Math.max(0, this.focus - 1));
    else if (code === 'Enter' || code === 'Space') this.pick(this.focus);
    else if (/^(Digit|Numpad)[1-3]$/.test(code)) this.pick(Number(code.slice(-1)) - 1);
    else return false;
    return true;
  }

  // -------------------------------------------------------------------------------------------------------------------- time

  update(dt: number, night: NightGlance | null, frame: NightFrame): void {
    this.time += dt;
    this.frame = frame;
    if (night) this.night = night;
    const { night: n } = this;
    this.view.visible = n !== null && this.done;
    this.street.visible = this.view.visible;
    if (!n || !this.done) return;
    this.prints.sharpen(this.app.scale * this.app.renderer.resolution * Math.max(1, this.size));
    if (!frame.riding || this.shown === 0) this.safe = n.home;
    if (this.shown === 0) [this.score, this.home] = [n.score, n.home];
    this.shown = approach(this.shown, frame.hidden ? 0 : 1, 0.09, dt);
    if (n.score > this.score + 1) this.bump.target = 0.4;
    else this.bump.target = 0;
    this.score = Math.abs(n.score - this.score) < 1 ? n.score : approach(this.score, n.score, 0.12, dt);
    this.home = Math.abs(this.safe - this.home) < 1 ? this.safe : approach(this.home, this.safe, 0.2, dt);
    this.bump.step(dt);
    this.ring.step(dt);
    n.wishes.forEach((w, i) => {
      const at = this.wishes[i]!;
      if (at.now >= 0 && w.now > at.now && w.n < 100) at.hop.kick(7);
      at.now = w.now;
      at.state = w.state;
      at.hop.step(dt);
      at.stamp = w.state === 'open' ? 0 : Math.min(1, at.stamp + dt / 0.2);
    });
    // The cards.
    const wants = frame.choosing !== null && n.offers.length > 1 && !frame.hidden;
    this.road = wants ? this.road + dt : 0;
    if (wants && !this.open && frame.next === null && this.road >= FARES) {
      this.offers = n.offers;
      [this.open, this.since, this.focus, this.picked] = [true, 0, 0, null];
      this.calls.sound('cards');
    }
    if (!wants || frame.next !== null) this.open = false;
    this.since += dt;
    this.cards = this.open ? Math.min(1, this.cards + dt / COME) : Math.max(0, this.cards - dt / 0.5);
    this.offers.forEach((_o, i) => (this.lift[i] = approach(this.lift[i]!, i === this.focus && (this.open || this.picked !== null) ? 1 : 0, 0.05, dt)));
    // The sign.
    const sign = frame.who ?? '';
    if (sign !== this.sign && this.signed > 0.02) this.signed = approach(this.signed, 0, 0.05, dt);
    else [this.sign, this.signed] = [sign, sign ? Math.min(1, this.signed + dt / 0.32) : 0];

    this.home_(dt);
    this.prints.draw(() => this.draw(n));
  }

  /** They jump out, land, and run: out of the picture on the left. */
  private home_(dt: number): void {
    this.waiting = this.waiting.filter((w) => (w.at > this.time ? true : (this.runners.push(w.r), false)));
    const v = this.app.visible;
    for (let i = this.runners.length - 1; i >= 0; i--) {
      const r = this.runners[i]!;
      r.t += dt;
      r.x -= r.speed * dt;
      if (r.x < v.x - 120) this.runners.splice(i, 1);
    }
    const { run, art } = this;
    run.begin();
    for (const r of [...this.runners].sort((a, b) => a.land - b.land)) {
      const fall = clamp01(r.t / 0.36);
      const air = fall < 1;
      const y = air ? r.y + (r.land - r.y) * fall * fall - 90 * Math.sin(Math.PI * fall) : r.land - 26 * Math.abs(Math.sin(r.t * 11));
      const step = Math.floor(r.t * 7) % 2;
      run.pic(art.pic[`run${r.who}${air ? 0 : step}`]!, { x: r.x, y, rot: air ? -0.5 * (1 - fall) : -0.07, sx: r.size });
    }
    run.end(this.time);
  }

  private figures(b: InkBatch, n: number, x: number, y: number, size: number, align: 0 | 0.5 = 0): number {
    const { art } = this;
    const text = Math.round(n).toLocaleString('en-US');
    const k = size / FIGURE;
    let w = 0;
    for (const c of text) w += art.advance.get(c)! * k;
    let at = x - w * align;
    for (const c of text) {
      b.pic(art.pic[`n${c}`]!, { x: at, y, sx: k });
      at += art.advance.get(c)! * k;
    }
    return w;
  }
  /** One line of text as a picture; (x, y) is its left end, or its middle. */
  private line(text: string, x: number, y: number, size: number, color: number, o: { k?: number; font?: string; middle?: boolean; alpha?: number; rot?: number } = {}): number {
    const { k = 1, font = 'Tabela Text', middle = false, alpha = 1, rot = 0 } = o;
    const w = widthOf(text, size, font);
    const x0 = middle ? -w / 2 : 0;
    const box: PrintBox = [x0 - 4, -size, x0 + w + 6, size * 0.4];
    const pic = this.prints.get(`${font}${size}${color}${middle}${text}`, box, (p) => void p.text(text, x0, 0, size, color, { font, align: 'left', slip: 0 }));
    this.words.pic(pic, { x, y, sx: k, rot }, alpha);
    return w * k;
  }

  private draw(n: NightGlance): void {
    for (const b of [this.low, this.giants, this.words, this.top]) b.begin();
    this.plate(n);
    this.tickets(n);
    if (this.signed > 0.01) this.who(n);
    if (this.cards > 0) this.junction();
    for (const b of [this.low, this.giants, this.words, this.top]) b.end(this.time);
  }

  private plate(n: NightGlance): void {
    const { low, top, art } = this;
    const v = this.app.visible;
    const s = this.frame.scale;
    const up = 1 - this.shown;
    const x = v.x + (18 + PLATE.w / 2) * s;
    const y = v.y + (14 + PLATE.h / 2) * s - 220 * up * s;
    const k = s * (1 + 0.02 * this.bump.value);
    low.pic(art.pic.plate!, { x, y, sx: k, rot: 0.004 * this.ring.value });
    const { x: dx, r } = PLATE.dial;
    const [cx, cy] = [x + dx * k, y];
    low.pic(art.pic.dial!, { x: cx, y: cy, sx: k * (1 + 0.012 * this.ring.value), rot: 0.02 * this.ring.value });
    // What is left of the night, as a piece of cake. It burns red in the last hour.
    const a0 = -Math.PI / 2 + (Math.min(HOURS, n.clock) * Math.PI) / HOURS;
    const last = n.clock > HOURS - 1;
    const beat = last ? 0.5 + 0.5 * Math.sin(this.time * 6) : 0;
    if (n.clock < HOURS - 0.01) {
      const pts = [cx, cy];
      for (let i = 0; i <= 14; i++) {
        const a = a0 + ((Math.PI / 2 - a0) * i) / 14;
        pts.push(cx + r * 0.7 * k * Math.cos(a), cy + r * 0.7 * k * Math.sin(a));
      }
      top.area(pts, last ? mix(TOMATO, SUNFLOWER, 0.5 * beat) : SUNFLOWER, () => 0.12);
    }
    top.pic(art.pic.hand!, { x: cx, y: cy, rot: a0 + Math.PI / 2, sx: k });
    const left = x - 52 * k;
    this.line(`NIGHT ${this.frame.number}`, left, y - 27 * k, 21, SUNFLOWER, { k });
    this.line(last ? 'last hour' : 'coins', x + 146 * k - widthOf(last ? 'last hour' : 'coins', 19) * k, y - 27 * k, 19, last ? mix(TOMATO, PAPER, 0.35) : DIM, { k });
    this.figures(top, this.score, left, y + 17 * k, 45 * k * (1 + 0.04 * Math.max(0, this.bump.value)));
    top.pic(art.pic.house!, { x: left + 12 * k, y: y + 40 * k, sx: 0.66 * k });
    const w = this.figures(top, this.home, left + 32 * k, y + 48 * k, 23 * k);
    this.line('home', left + 40 * k + w, y + 47 * k, 21, PAPER, { k });
  }

  private tickets(n: NightGlance): void {
    const { low, top, art } = this;
    const v = this.app.visible;
    const s = this.frame.scale * 0.96;
    // The three are written by one hand.
    const size = Math.min(23, ...n.wishes.map((w) => (23 * 240) / widthOf(w.text, 23)));
    n.wishes.forEach((w, i) => {
      const at = this.wishes[i]!;
      // Beside the cord of the pause disc, on two strings of their own.
      const x = v.x + v.width - (20 + TICKET.w / 2) * s;
      const y = v.y + (36 + i * (TICKET.h + 6)) * s - (1 - this.shown) * 300 * s;
      if (i === 0) for (const q of [-1, 1]) low.ribbon([x + q * 118 * s, v.y - 20, x + q * 118 * s, y + 2.05 * (TICKET.h + 6) * s], 4 * s, INK);
      const rot = (i % 2 ? 0.012 : -0.014) + 0.004 * at.hop.value;
      const k = s * (1 + 0.012 * at.hop.value);
      low.pic(art.pic[w.state === 'granted' ? 'granted' : w.state === 'lost' ? 'lost' : 'ticket']!, { x, y, rot, sx: k });
      const color = w.state === 'lost' ? mix(NAVY, PAPER, 0.62) : INK;
      this.line(w.text, x - 148 * k, y + 6 * k, Math.floor(size * 2) / 2, color, { k, rot });
      if (w.state === 'open') {
        const small = (q: number): string => (q >= 10_000 ? `${Math.floor(q / 1000)}K` : `${Math.floor(q)}`);
        const until = w.id === 'calm';
        this.line(until ? `${Math.floor(w.now)}/${w.n}` : small(w.now), x + 128 * k, y + 7 * k, 22, mix(TOMATO, INK, 0.12), { k, middle: true, rot });
        const full = clamp01(w.now / w.n);
        if (full > 0.01) top.ribbon([x - 148 * k, y + 16 * k, x - 148 * k + 236 * k * full, y + 16 * k], 4.6 * k, TOMATO);
      } else if (w.state === 'granted') {
        const t = at.stamp;
        top.pic(art.pic.star!, { x: x + 128 * k, y, rot: 0.2, sx: k * (t < 1 ? 2.6 - 1.6 * t * t : 1) }, clamp01(t * 3));
      } else top.pic(art.pic.strike!, { x: x - 34 * k, y: y + 1, rot: -0.02, sx: 0.8 * k * clamp01(at.stamp), sy: k });
    });
  }

  /** Who is at the door: the name; who it is, if it is one of the strange ones; and what the guest wants. */
  private who(n: NightGlance): void {
    const { top, art, prints } = this;
    const v = this.app.visible;
    const s = this.frame.scale;
    const u = outBack(this.signed, 1.2);
    const [x, y] = [v.x + 18 * s - 520 * (1 - u) * s, v.y + 150 * s];
    const { visitor, guests } = n;
    const name = this.sign;
    const big = visitor ? 31 : 28;
    const lines = [...(visitor ? [visitor.about] : [])];
    const wide = Math.max(widthOf(name, big, 'Tabela Display') + (visitor ? 48 : 0), ...lines.map((l) => widthOf(l, 21)), ...guests.map((g) => widthOf(GUEST_SIGN[g], 20) + 44)) + 40;
    const h = 46 + lines.length * 26 + guests.length * 42;
    const key = `sign ${name} ${visitor?.id ?? ''} ${guests.join()}`;
    const pic = prints.get(key, [-10, -10, wide + 14, h + 14], (p) => {
      p.solid([0, 4, wide - 3, 0, wide, h - 3, 3, h], visitor ? NAVY : CREAM, 5, { shade: 0.32, slip: 0.8 });
      if (visitor) p.line([9, 12, wide - 11, 9, wide - 9, h - 11, 11, h - 9], 2.6, { color: SUNFLOWER, closed: true });
      p.text(name, visitor ? 60 : 18, 36, big, visitor ? SUNFLOWER : INK, { font: 'Tabela Display', align: 'left', slip: 0 });
      lines.forEach((l, i) => p.text(l, 20, 64 + i * 26, 21, PAPER, { align: 'left', slip: 0 }));
      guests.forEach((g, i) => p.text(GUEST_SIGN[g], 60, 74 + lines.length * 26 + i * 42, 20, visitor ? PAPER : INK, { align: 'left', slip: 0 }));
    });
    const rot = -0.008;
    this.words.pic(pic, { x, y, sx: s, rot }, clamp01(this.signed * 4));
    if (visitor) top.pic(art.pic.crescent!, { x: x + 36 * s, y: y + 27 * s, sx: 0.8 * s, rot: -0.35 + 0.1 * Math.sin(this.time * 2) }, clamp01(this.signed * 3));
    guests.forEach((g, i) => {
      const beat = 1 + 0.05 * Math.sin(this.time * 5 + i);
      const p = art.pic[`rule.${g}`];
      if (p) top.pic(p, { x: x + 36 * s, y: y + (67 + lines.length * 26 + i * 42) * s, sx: 0.72 * s * beat }, clamp01(this.signed * 3));
    });
  }

  private junction(): void {
    const { low, giants, top, art, offers } = this;
    const v = this.app.visible;
    const k0 = this.size;
    offers.forEach((o, i) => {
      const r = this.spot(i);
      const lift = this.lift[i]!;
      const mine = this.picked === i;
      const wait = i * 0.14;
      const t = this.open ? outBack(clamp01((this.cards - wait * 0.7) / (1 - wait)), 1.3) : mine ? smooth(clamp01(this.cards * 1.6)) : smooth(clamp01(this.cards * 2.6 - 1.6));
      const k = k0 * (1 + 0.05 * lift);
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2 - (1 - t) * (v.height * 0.5 + r.height) - 14 * lift;
      const rot = 0.02 * Math.sin(this.time * 1.7 + i * 2) * (1 - 0.6 * lift) + (1 - t) * 0.12 * (i - 1);
      const [c, sn] = [Math.cos(rot), Math.sin(rot)];
      const at = (dx: number, dy: number): { x: number; y: number } => ({ x: x + (dx * c - dy * sn) * k, y: y + (dx * sn + dy * c) * k });
      if (lift > 0.02) low.pic(art.pic.glow!, { x, y, rot, sx: k }, lift);
      const dim = this.open ? 0.26 * (1 - lift) : 0;
      low.wash = giants.wash = dim > 0.01 ? { color: NAVY, k: dim, keep: 0.4 } : null;
      low.pic(art.pic[`card${i}`]!, { x, y, rot, sx: k });
      const kind = (KIND[o.district] ?? 'ferry') as GiantKind;
      const g = art.giant[kind];
      const tall = g.box[3] - g.box[1];
      const zoom = Math.min(1.5, 214 / tall, 300 / (g.box[2] - g.box[0]));
      const hop = lift * 5 * Math.abs(Math.sin(this.time * 6));
      giants.pic(g, { ...at(-((g.box[0] + g.box[2]) / 2) * zoom, 2 - hop), rot, sx: k * zoom });
      low.wash = giants.wash = null;
      const face = (key: string, w: number, y0: number, y1: number, paint: Parameters<Prints['get']>[2]): void => this.words.pic(this.prints.get(key, [-w / 2, y0, w / 2, y1], paint, k0), { x, y, rot, sx: k });
      const { guests, visitors } = o;
      face(`card ${o.district} ${o.people} ${guests.join()} ${visitors.map((q) => q.id).join()}`, 352, 10, 236, (p) => {
        const name = Math.min(37, (37 * 320) / widthOf(o.name, 37, 'Tabela Display'));
        p.text(o.name, 0, 52, name, INK, { font: 'Tabela Display', slip: 0 });
        p.text(`${o.people.toLocaleString('en-US')} people`, 0, 84, 24, mix(TOMATO, INK, 0.15), { slip: 0 });
        guests.forEach((q, j) => {
          const text = wrap(GUEST_SIGN[q], 256, 22);
          if (guests.length === 1) text.forEach((l, m) => p.text(l, -106, 124 + (m - (text.length - 1) / 2) * 25, 22, INK, { align: 'left', slip: 0 }));
          else p.text(GUEST_SIGN[q], -124, 111 + j * 31, Math.min(19, (19 * 280) / widthOf(GUEST_SIGN[q], 19)), INK, { align: 'left', slip: 0 });
        });
        if (visitors.length > 0) {
          const first = visitors[0]!.name;
          const text = visitors.length > 1 ? `${first}, and more` : first;
          p.solid(rrect(-160, 160, 320, 52, 12), NAVY, 4.4, { slip: 0.6 });
          p.text(text, 18, 194, Math.min(22, (22 * 250) / widthOf(text, 22)), SUNFLOWER, { slip: 0 });
        } else p.text('Nobody strange. Probably.', 0, 193, 20, mix(CREAM, INK, 0.55), { slip: 0 });
      });
      const small = guests.length > 1;
      guests.forEach((q, j) => {
        const pic = art.pic[`rule.${q}`];
        if (pic) top.pic(pic, { ...at(small ? -144 : -136, small ? 104 + j * 31 : 117), rot, sx: k * (small ? 0.56 : 0.86) });
      });
      if (visitors.length > 0) top.pic(art.pic.crescent!, { ...at(-134, 186), rot: rot - 0.3, sx: k * 0.86 });
      top.pic(art.pic[`tin${i + 1}`]!, { ...at(-CARD.w / 2 + 14, -CARD.h / 2 + 14), rot: rot - 0.08, sx: k });
    });
    // The fuse: when it has burnt down, the bus takes the first one by itself.
    if (this.open && this.frame.choosing !== null) {
      const u = clamp01(this.frame.choosing / (NIGHT.road - FARES));
      const long = Math.min(900, v.width * 0.56);
      const y = v.y + v.height * 0.5 + (CARD.h / 2 + 46) * k0;
      const x0 = v.x + v.width / 2 - long / 2;
      const pts: number[] = [];
      for (let i = 0; i <= 16; i++) pts.push(x0 + (long * u * i) / 16, y + 7 * Math.sin(i * 0.9 + 0.5));
      top.ribbon(pts, 13, INK, 0, 0, 1);
      top.ribbon(pts, 7, SUNFLOWER, 0, 0, 1);
      const flick = 1 + 0.18 * Math.sin(this.time * 31);
      top.pic(art.pic.fire!, { x: pts[32]!, y: pts[33]!, rot: this.time * 5, sx: flick * (u < 0.35 ? 1.35 : 1) });
    }
  }

  state(): Record<string, unknown> {
    const r = (x: Rect): { x: number; y: number } => ({ x: Math.round(x.x + x.width / 2), y: Math.round(x.y + x.height / 2) });
    return { open: this.open, ready: this.done, focus: this.focus, cards: this.open ? this.offers.map((o, i) => ({ district: o.district, ...r(this.spot(i)) })) : [], runners: this.runners.length, sign: this.sign, uploads: this.prints.uploads, wipes: this.prints.wipes };
  }
}
