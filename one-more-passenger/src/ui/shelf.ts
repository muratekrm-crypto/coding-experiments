import { approach, Spring } from '../engine/spring.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { ell, type Painter } from '../render/ink.ts';
import { hookX, TAG, WALL } from './art.ts';
import { clamp01, hash, lerp, outBack, slice, smooth, type Desk, type Rect } from './kit.ts';
import { commas, short, type HudModel, type OfferView } from './model.ts';
import { widthOf, wrap } from './prints.ts';
import { HANG } from './parts/pictures.ts';

/** How large parts are on the rail. */
const PART = 0.62;
const HOOK_Y = WALL.pole + 14;
/** Seconds that the seller looks over the rail, with what they say. */
const SELLS = 3.4;
const DEEP = mix(TURQUOISE, INK, 0.5);
/** Seconds that a part flies to the bus. */
const FLY = 0.52;

interface Slot {
  offer: OfferView | null;
  id: string | null;
  /** Kept back while the bought one still hangs there. */
  gone: boolean;
  swing: Spring;
  tag: Spring;
  size: Spring;
  hop: Spring;
  /** Money for it, 0..1: so much of the colour has been printed. */
  share: number;
  turn: number;
  /** It can be bought and nobody has looked at it yet. */
  news: number;
  due: number;
  glint: number;
}

interface Flight {
  id: string;
  x: number;
  y: number;
  t: number;
  to: () => { x: number; y: number; scale?: number };
  done: () => void;
}

/**
 * The wall of the garage, carried along: a low rail at the foot of the picture, before the wheels of the bus and under every face. Parts
 * hang on its hooks, each with its price beside it. A part gets its colour from the foot up as the money comes in: when it is whole, it
 * can be bought. The last hook shows only the outline of what follows.
 */
export class Shelf {
  /** Middle of its foot. */
  readonly at = { x: 1101, y: 1080, scale: 1 };
  readonly rect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  /** Returns false if it was not sold. */
  onBuy: (id: string) => boolean | void = () => {};
  /** Somebody wanted what they cannot pay for. */
  onShort: () => void = () => {};
  /** Hook under the mouse, and the one chosen by keyboard. */
  hover = -1;
  focus = -1;
  private focusFor = 0;
  private readonly slots: Slot[] = Array.from({ length: WALL.hooks }, (_, i) => ({
    offer: null, id: null, gone: false, swing: new Spring(0, { freq: 1.35 + i * 0.03, damping: 0.09 }), tag: new Spring(0, { freq: 2.1 + i * 0.05, damping: 0.09 }), size: new Spring(0, { freq: 3.2, damping: 0.36 }),
    hop: new Spring(0, { freq: 3, damping: 0.3 }), share: 0, turn: 0, news: 0, due: 0.4 + i * 0.17, glint: 9,
  }));
  private readonly flights: Flight[] = [];
  private fresh = true;
  private seller = { x: 0, t: 99, say: (): void => {} };

  hit(x: number, y: number): number {
    const s = this.at.scale;
    const dy = (y - this.at.y) / s;
    if (dy < -WALL.h || dy > 6) return -1;
    const i = Math.floor(((x - this.at.x) / s - hookX(0) + 45) / WALL.step);
    if (i < 0 || i >= WALL.hooks - 1 || Math.abs(x - this.at.x) / s > WALL.w / 2) return -1;
    return this.slots[i]!.id ? i : -1;
  }
  /** Buy what hangs there. By mouse or by number. */
  press(i: number, byKey = false): void {
    const slot = this.slots[i];
    if (!slot?.id) return;
    if (byKey) {
      this.focus = i;
      this.focusFor = 2.6;
    }
    slot.news = 0;
    if (this.onBuy(slot.id) !== false) {
      this.focusFor = Math.min(this.focusFor, 0);
      this.hover = -1;
      return;
    }
    // No: it shakes its head, and the tag jumps.
    slot.swing.kick(15);
    slot.tag.kick(-46);
    slot.hop.kick(120);
    if (!slot.offer?.affordable) this.onShort();
  }
  /** Show which one is meant without buying it: for arrow keys and gamepads. */
  choose(i: number): void {
    this.focus = i;
    this.focusFor = i < 0 ? 0 : 4;
  }

  /** A part that has just been bought leaves its hook and flies to its place. `done` runs as it hits the metal. */
  fly(id: string, to: Flight['to'], done: () => void): void {
    const i = this.slots.findIndex((s) => s.id === id && !s.gone);
    const s = this.at.scale;
    const slot = this.slots[Math.max(0, i)]!;
    if (i >= 0) slot.gone = true;
    this.flights.push({ id, x: this.at.x + hookX(Math.max(0, i)) * s, y: this.at.y + (HOOK_Y + 40) * s, t: 0, to, done });
    for (const o of this.slots) o.swing.kick((hash(i + o.due) - 0.5) * 3);
  }
  /** Where the tag of a part hangs: coins fly there. */
  tagOf(id: string): { x: number; y: number } {
    const i = Math.max(0, this.slots.findIndex((s) => s.id === id));
    return { x: this.at.x + (hookX(i) + TAG.x + TAG.mid) * this.at.scale, y: this.at.y + (HOOK_Y + TAG.y) * this.at.scale };
  }
  /** Something shook the street: they all swing. */
  shake(k: number): void {
    this.slots.forEach((s, i) => {
      s.swing.kick(k * (0.8 + 0.5 * hash(i)));
      s.tag.kick(-k * 1.6 * (0.7 + 0.6 * hash(i + 4)));
    });
  }

  /** The seller gives in: up they come behind the thing nobody can pay for, and say so. */
  sell(say: () => void): void {
    const i = this.slots.findIndex((s) => s.offer && !s.gone);
    this.seller = { x: hookX(Math.max(0, i)) + TAG.x, t: 0, say };
    for (const s of this.slots) if (s.offer) s.tag.kick(-26);
  }
  /** Over the head of the seller, while they are there. */
  get mouth(): { x: number; y: number } {
    return { x: this.at.x + this.seller.x * this.at.scale, y: this.at.y - (WALL.h + 60) * this.at.scale };
  }

  update(dt: number, m: HudModel): void {
    const early = this.seller.t < 0.26;
    this.seller.t += dt;
    // First they are up, then they speak.
    if (early && this.seller.t >= 0.26) this.seller.say();
    this.focusFor -= dt;
    if (this.focusFor <= 0) this.focus = -1;
    this.slots.forEach((s, i) => {
      const last = i === WALL.hooks - 1;
      const offer = last ? null : (m.offers.find((o) => o.hook === i) ?? null);
      const id = last ? m.next : (offer?.id ?? null);
      // The bought one is gone, and maybe the same again hangs there now, one level up.
      const changed = id !== s.id || (s.gone && (offer?.owned ?? 0) !== (s.offer?.owned ?? 0));
      if (changed) {
        const was = s.offer;
        s.id = id;
        s.gone = false;
        s.offer = offer;
        s.size.snap(this.fresh ? 1 : 0);
        s.size.target = id ? 1 : 0;
        if (!this.fresh) {
          s.swing.snap(0);
          s.swing.kick(6);
          s.tag.kick(-10);
        }
        s.news = offer?.affordable && !this.fresh ? 1 : 0;
        if (offer) s.share = was || this.fresh ? clamp01(m.money / offer.price) : 0;
      } else if (offer) {
        if (offer.affordable && !s.offer?.affordable) {
          s.news = 1;
          s.due = 0;
          s.glint = 0;
        }
        s.offer = offer;
      }
      if (offer) s.share = approach(s.share, offer.affordable ? 1 : Math.min(0.97, m.money / offer.price), 0.07, dt);
      const shown = i === this.hover || i === this.focus;
      s.turn = clamp01(s.turn + (shown && s.id && !s.gone ? dt : -dt * 1.3) / 0.17);
      if (shown) s.news = 0;
      // What is new and can be paid for cannot keep still.
      s.due -= dt;
      if (s.due < 0 && offer?.affordable && !s.gone) {
        s.due = s.news > 0 ? 0.85 : 3.4 + i * 0.3;
        s.swing.kick((s.news > 0 ? 9 : 2.2) * (hash(this.slots.length * i + s.swing.value) < 0.5 ? 1 : -1));
        s.tag.kick(s.news > 0 ? 22 : 5);
        if (s.news > 0) {
          s.hop.kick(-240);
          s.size.kick(1.4);
        }
      }
      s.glint += dt;
      s.swing.step(dt);
      s.tag.step(dt);
      s.size.step(dt);
      s.hop.step(dt);
    });
    this.fresh = false;
    for (const f of this.flights) {
      const was = f.t;
      f.t += dt;
      if (was < FLY && f.t >= FLY) f.done();
    }
    let j = 0;
    for (const f of this.flights) if (f.t < FLY + 0.3) this.flights[j++] = f;
    this.flights.length = j;
    const s = this.at.scale;
    this.rect.x = this.at.x - (WALL.w / 2 + 8) * s;
    this.rect.y = this.at.y - (WALL.h + 8) * s;
    this.rect.width = (WALL.w + 16) * s;
    this.rect.height = (WALL.h + 20) * s;
  }

  draw(desk: Desk): void {
    const { back: b, backPrint: t, art, prints } = desk;
    const s = this.at.scale;
    this.drawSeller(desk);
    b.pic(art.pic.wall!, { x: this.at.x, y: this.at.y, sx: s });
    this.slots.forEach((slot, i) => {
      const hx = this.at.x + hookX(i) * s;
      const hy = this.at.y + HOOK_Y * s;
      const { id, offer } = slot;
      if (i < WALL.hooks - 1) {
        const on = i === this.focus || i === this.hover;
        b.pic(art.pic[`key${i + 1}`]!, { x: hx + (TAG.x + TAG.mid) * s, y: this.at.y + (-WALL.h + 5) * s, sx: s * (on ? 1.3 : 1) });
      }
      if (!id || slot.gone) return;
      const grow = Math.max(0, slot.size.value);
      // It swings, but never as far as its neighbours.
      const a = 0.2 * Math.tanh(slot.swing.value * 0.4);
      const k = PART * s * grow;
      const y = hy + slot.hop.value * s;
      const place = { x: hx, y, rot: a, sx: k * (i === this.hover ? 1.07 : 1) };
      if (i === this.focus) b.pic(art.pic.ring!, { x: hx - Math.sin(a) * 38 * s, y: y + 38 * s, rot: 0.06 * Math.sin(desk.time * 5), sx: 0.7 * s * (0.98 + 0.03 * Math.sin(desk.time * 9)) });
      const pic = (kind: string) => art.pic[`${kind}:${id}`] ?? art.pic[`${kind}:`]!;
      if (!offer) {
        // What follows: an outline, and a question.
        b.pic(pic('dark'), place);
        const q = prints.get('what', [-22, -34, 24, 10], (p) => void p.text('?', 0, 0, 40, PAPER, { outline: 2.5 }));
        t.pic(q, { x: hx - Math.sin(a) * 46 * s, y: y + 54 * s, rot: 0.1 * Math.sin(desk.time * 1.7), sx: 0.8 * s * grow });
        return;
      }
      const have = offer.affordable && slot.share > 0.985 ? 1 : slot.share;
      if (have < 1) b.pic(pic('pale'), place);
      if (have > 0.01) {
        // From the foot of the drawing, not of its box.
        const [, y0, , y1] = HANG;
        const line = lerp(118, 14, have);
        b.pic(have >= 1 ? pic('hang') : slice(pic('hang'), (line - y0) / (y1 - y0), 1), place);
      }
      if (slot.glint < 0.5) {
        const u = slot.glint / 0.5;
        for (let n = 0; n < 5; n++) {
          const w = n * 1.26 + 0.5;
          b.pic(art.pic.glint!, { x: hx + Math.cos(w) * (30 + 26 * u) * s, y: y + (40 + Math.sin(w) * (30 + 22 * u)) * s, rot: u * 2, sx: s * 0.8 * Math.sin(u * Math.PI) });
        }
      }
      this.drawTag(desk, slot, offer, hx + TAG.x * s, hy + (TAG.y + slot.hop.value * 0.3) * s, s * grow);
    });
    this.slots.forEach((slot, i) => {
      if (slot.turn > 0.5 && slot.offer) this.drawCard(desk, slot.offer, i, smooth((slot.turn - 0.5) * 2));
    });
    this.drawFlights(desk);
  }

  /** The price tag, beside its part. It spins as its back is shown large, and shows the price again: that must stay in sight. */
  private drawTag(desk: Desk, slot: Slot, offer: OfferView, x: number, y: number, s: number): void {
    const { back: b, backPrint: t, art, prints } = desk;
    const w = 0.07 * Math.tanh(slot.tag.value * 0.5);
    const sy = s * Math.max(0.03, Math.abs(Math.cos(smooth(slot.turn) * Math.PI)));
    b.ribbon([x + 3 * s, y, x - 12 * s, y - 12 * s, x - (TAG.x - 4) * s, y - (TAG.y - 2) * s], 1.8 * s, INK);
    b.pic(art.pic[offer.affordable ? 'tagYes' : 'tagNo']!, { x, y, rot: w, sx: s, sy });
    const put = (lx: number, ly: number): [number, number] => [x + lx * s * Math.cos(w) - ly * sy * Math.sin(w), y + lx * s * Math.sin(w) + ly * sy * Math.cos(w)];
    const cheaper = offer.full > offer.price;
    const trips = !offer.affordable && offer.trips ? offer.trips : 0;
    const two = cheaper || trips > 0;
    const num = (n: number): string => (n < 1e6 ? commas(n) : short(n));
    const price = prints.get(`price:${offer.price}`, [-56, -36, 56, 10], (p) => {
      const text = num(offer.price);
      p.text(text, 0, 0, Math.min(38, (32 * TAG.wide) / widthOf(text, 32, 'Tabela Display')), INK);
    });
    const [px, py] = put(TAG.mid, two ? -4 : 13);
    t.pic(price, { x: px, y: py, rot: w, sx: s, sy });
    if (!two) return;
    // What it cost before, or how many trips it still takes: in words, no smaller than any other line.
    const line = cheaper
      ? prints.get(`old:${offer.full}`, [-52, -26, 52, 8], (p) => {
          const text = num(offer.full);
          const size = Math.min(26, (24 * TAG.wide) / widthOf(text, 24));
          const half = widthOf(text, size) / 2;
          p.text(text, 0, 0, size, mix(PAPER, INK, 0.72), { font: 'Tabela Text' }).line([-half - 4, -5, half + 4, -11], 3.4, { color: TOMATO, ends: [0.8, 0.4] });
        })
      : prints.get(`trips:${Math.min(99, trips)}`, [-52, -26, 52, 10], (p) => {
          const text = trips > 99 ? '99+ trips' : trips === 1 ? '1 trip' : `${trips} trips`;
          p.text(text, 0, 0, Math.min(26, (24 * TAG.wide) / widthOf(text, 24)), DEEP, { font: 'Tabela Text' });
        });
    const jig = !cheaper && trips === 1 ? 1.5 * Math.sin(desk.time * 9) : 0;
    const [ox, oy] = put(TAG.mid, 27 + jig);
    t.pic(line, { x: ox, y: oy, rot: w, sx: s, sy });
  }

  /** Behind the rail: eyebrows up, and down again when it has been said. */
  private drawSeller(desk: Desk): void {
    const { t, x } = this.seller;
    if (t >= SELLS) return;
    const s = this.at.scale;
    const up = outBack(clamp01(t / 0.32), 1.5) * (1 - smooth(clamp01((t - SELLS + 0.3) / 0.3)));
    // They nod as they talk.
    const nod = t < 1.6 ? 4 * Math.abs(Math.sin(t * 9)) : 0;
    desk.back.pic(desk.art.pic.seller!, { x: this.at.x + x * s, y: this.at.y - (WALL.h - 134 * (1 - up) + nod) * s, rot: 0.05 * Math.sin(t * 5), sx: s });
  }

  /** The back of the tag, large: what the part does. It rises over the wall, so that the other prices stay in sight. */
  private drawCard(desk: Desk, offer: OfferView, i: number, u: number): void {
    const s = this.at.scale;
    const size = 26;
    // Low and wide: it lies over the skirt of the bus and leaves the people alone.
    const lines = wrap(offer.about, 560, size);
    // The price again, because the hand lies over the tag.
    const price = offer.price < 1e6 ? commas(offer.price) : short(offer.price);
    const wide = Math.max(widthOf(offer.name, 34, 'Tabela Display') + widthOf(price, 40, 'Tabela Display') + 40 + 13 * Math.min(8, offer.owned), ...lines.map((l) => widthOf(l, size))) + 48;
    const high = 62 + lines.length * 32;
    const text = `card:${offer.id}:${offer.affordable}:${offer.owned}:${price}`;
    const pic = desk.prints.get(text, [-wide / 2 - 10, -high - 12, wide / 2 + 14, 12], (p) => paintCard(p, offer, price, lines, wide, high));
    const half = (wide / 2) * s;
    const limit = (WALL.w / 2 + 40) * s;
    const hx = this.at.x + (hookX(i) + 50) * s;
    const x = Math.max(this.at.x - limit + half, Math.min(this.at.x + limit - half, hx));
    const y = this.at.y - (WALL.h + 16) * s;
    // Its string goes down to the hook.
    desk.front.ribbon([x + (hx - x) * 0.6, y - 12 * s, hx, this.at.y - (WALL.h - 6) * s], 2.2 * s, INK);
    const k = outBack(u, 1.4);
    desk.frontPrint.pic(pic, { x: lerp(hx, x, u), y: y + 30 * (1 - u) * s, rot: 0.012 + 0.012 * Math.sin(desk.time * 2.3) + 0.12 * (1 - u), sx: s * Math.max(0.03, k), sy: s * lerp(0.6, 1, k) });
  }

  private drawFlights(desk: Desk): void {
    const { front: b, art } = desk;
    const s = this.at.scale;
    for (const f of this.flights) {
      const goal = f.to();
      if (f.t < FLY) {
        // First it jumps off the hook, then it is off.
        const u = f.t / FLY;
        const k = u < 0.22 ? 0 : ((u - 0.22) / 0.78) ** 1.7;
        const hop = Math.sin(Math.min(1, u / 0.3) * Math.PI) * 24 * s;
        const x = lerp(f.x, goal.x, k);
        const y = lerp(f.y, goal.y, k) - hop - Math.sin(k * Math.PI) * 190;
        const size = lerp(PART * s * (1 + 0.6 * Math.sin(Math.min(1, u * 2.4) * Math.PI)), (goal.scale ?? 1.2) * 0.86, k);
        const rot = (goal.x < f.x ? -1 : 1) * (0.25 * Math.sin(Math.min(1, u * 4) * Math.PI) + Math.PI * 2 * smooth(k));
        for (let i = 1; i <= 3 && k > 0; i++) {
          const q = Math.max(0, k - i * 0.055);
          const [tx, ty] = [lerp(f.x, goal.x, q), lerp(f.y, goal.y, q) - Math.sin(q * Math.PI) * 190];
          b.disc(tx, ty, (26 - i * 6) * s, PAPER);
        }
        const pic = art.pic[`hang:${f.id}`] ?? art.pic['hang:']!;
        // Turns about its middle.
        b.pic(pic, { x: x + Math.sin(rot) * 62 * size, y: y - Math.cos(rot) * 62 * size, rot, sx: size });
      } else {
        // Clank.
        const u = (f.t - FLY) / 0.3;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + 0.3;
          const r0 = (46 + 60 * u) * s;
          const r1 = r0 + 52 * (1 - u) * (i % 2 ? 1 : 0.6) * s;
          const p = [goal.x + Math.cos(a) * r0, goal.y + Math.sin(a) * r0, goal.x + Math.cos(a) * r1, goal.y + Math.sin(a) * r1];
          b.ribbon(p, [8 * (1 - u) * s, 5 * (1 - u) * s], INK);
          b.ribbon(p, [4.4 * (1 - u) * s, 2 * (1 - u) * s], i % 2 ? PAPER : SUNFLOWER);
        }
      }
    }
  }
}

function paintCard(p: Painter, o: OfferView, price: string, lines: string[], wide: number, high: number): void {
  const x = wide / 2;
  const s = [-x, -high + 20, -x + 16, -high, -x + 16, -high, x - 16, -high - 2, x - 16, -high - 2, x, -high + 18, x, -high + 18, x - 2, 2, x - 2, 2, -x + 1, 0, -x + 1, 0];
  p.solid(s, o.affordable ? SUNFLOWER : PAPER, 6, { shade: 0.35 });
  p.text(o.name, -x + 22, -high + 40, 34, o.affordable ? INK : TOMATO, { align: 'left' });
  p.text(price, x - 20, -high + 43, 40, INK, { align: 'right' });
  lines.forEach((l, i) => p.text(l, -x + 22, -high + 74 + i * 32, 26, INK, { font: 'Tabela Text', align: 'left' }));
  if (o.owned > 0) {
    // One dot for each one that is on the bus already.
    const from = x - 36 - widthOf(price, 40, 'Tabela Display');
    for (let i = 0; i < Math.min(8, o.owned); i++) p.solid(ell(from - i * 13, -high + 30, 5), TOMATO, 3, { shade: 0, slip: 0 });
  }
}
