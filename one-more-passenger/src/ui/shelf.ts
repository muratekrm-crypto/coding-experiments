import { BUTTON, DOES, EFFECT, SHOP } from '../core/data/text.ts';
import { approach, Spring } from '../engine/spring.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../render/palette.ts';
import { ell, poly, type Painter } from '../render/ink.ts';
import { hookX, PLACE, TAG, WALL } from './art.ts';
import { clamp01, hash, lerp, outBack, slice, smooth, type Desk, type Rect } from './kit.ts';
import { commas, short, type HudModel, type OfferView } from './model.ts';
import { widthOf, wrap } from './prints.ts';
import { HANG } from './parts/pictures.ts';

/** How large parts are on the rail. */
const PART = 0.62;
const HOOK_Y = WALL.pole + 14;
/** The last hook: what follows. */
/** Letters over the hooks: at most so large, and the room there is for them. */
const SIGN = 28;
const SIGN_ROOM = PLACE.to - 6 - (PLACE.from + 36);
/** So far the mouse has to go after a purchase before a card opens again. */
const RESTS = 48;
const LAST = WALL.hooks - 1;
/** Seconds that the seller looks over the rail, with what they say. */
const SELLS = 3.4;
const DARK = mix(TURQUOISE, INK, 0.58);
/** Seconds that a part flies to the bus. */
const FLY = 0.52;
/** Seconds that a new thing takes from the last hook to its own, that it is called new, and that a word hangs where a part was bolted on. */
const MOVES = 0.6;
const NEW = 40;
const TELLS = 2.7;
/** Seconds from one touch of the showing hand to the next. */
const TAP = 1.3;

interface Slot {
  offer: OfferView | null;
  id: string | null;
  /** Kept back while the bought one still hangs there. */
  gone: boolean;
  swing: Spring;
  tag: Spring;
  size: Spring;
  hop: Spring;
  /** The money in the purse is enough for it; and how far its light is on, 0..1. */
  can: boolean;
  lit: number;
  /** Money for it, 0..1: so much of the colour has been printed, and so full is the tube on its tag. */
  share: number;
  turn: number;
  /** It can be bought and nobody has looked at it yet. */
  news: number;
  due: number;
  glint: number;
  /** Seconds since it came here from the last hook, and how long it is still called new. */
  moved: number;
  fresh: number;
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
 * The stall of the garage, carried along: a low rail at the foot of the picture, before the wheels of the bus and under every face. Parts
 * hang on its hooks, each in a place of its own: over it in two words what it does, beside it the price. As long as the money in the
 * purse is not enough the place is dark, and a tube on the tag fills with coins. When it is enough the light goes on, and the tag says so.
 * The last hook shows only the outline of what follows, and how many people that takes.
 */
export class Shelf {
  /** Middle of its foot. */
  readonly at = { x: 1101, y: 1080, scale: 1 };
  readonly rect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  /** The window: nothing of it hangs outside. */
  view: Rect = { x: 0, y: 0, width: 1920, height: 1080 };
  /** How much larger than the rest of the interface it is drawn: so much finer are its prints. */
  crisp = 1;
  /** Returns false if it was not sold. */
  onBuy: (id: string) => boolean | void = () => {};
  /** Somebody wanted what they cannot pay for: so much is missing. */
  onShort: (missing: number) => void = () => {};
  /** The light over a thing goes on: from now on the money is enough. */
  onLit: (id: string) => void = () => {};
  /** Hook under the mouse, and the one chosen by keyboard. */
  hover = -1;
  focus = -1;
  /** The mouse is over what follows. */
  peek = false;
  /** Hook at which a small hand shows how it is done, -1 = none. Its coins come out of `till`. */
  guide = -1;
  readonly till = { x: 0, y: 0 };
  /** Hook of what somebody wanted in vain. */
  asked = 0;
  /** Where a card lies open, and the board that says that there is a sale: no words go there. */
  card: Rect | null = null;
  sale: Rect | null = null;
  /** And where it says what has just been bolted on. */
  readonly tells: Rect[] = [];
  private sales = 0;
  /** The card shakes its head, too. */
  private readonly jolt = new Spring(0, { freq: 6, damping: 0.16 });
  private taught = 0;
  /** The mouse, and where it was as something was bought with it. */
  private readonly mouse = { x: 0, y: 0 };
  private rests: { x: number; y: number } | null = null;
  private hand = 0;
  private handAt = 0;
  private focusFor = 0;
  private money = 0;
  private readonly slots: Slot[] = Array.from({ length: WALL.hooks }, (_, i) => ({
    offer: null, id: null, gone: false, swing: new Spring(0, { freq: 1.35 + i * 0.03, damping: 0.09 }), tag: new Spring(0, { freq: 2.1 + i * 0.05, damping: 0.09 }), size: new Spring(0, { freq: 3.2, damping: 0.36 }),
    hop: new Spring(0, { freq: 3, damping: 0.3 }), can: false, lit: 0, share: 0, turn: 0, news: 0, due: 0.4 + i * 0.17, glint: 9, moved: 9, fresh: 0,
  }));
  private readonly flights: Flight[] = [];
  /** Words that hang for a while where something was bolted on. */
  private readonly told: { word: string; t: number; to: Flight['to'] }[] = [];
  private fresh = true;
  private seller = { x: 0, t: 99, say: (): void => {} };

  hit(x: number, y: number): number {
    const i = this.placeAt(x, y);
    return i >= 0 && i < LAST && this.slots[i]!.id ? i : -1;
  }
  private placeAt(x: number, y: number): number {
    const s = this.at.scale;
    const dy = (y - this.at.y) / s;
    const dx = (x - this.at.x) / s;
    if (dy < -WALL.h || dy > 12 || Math.abs(dx) > WALL.w / 2) return -1;
    return Math.max(0, Math.min(LAST, Math.floor((dx - hookX(0) - PLACE.from) / WALL.step)));
  }
  /** The mouse is here. */
  point(x: number, y: number): void {
    // Somebody has just bought here, and the mouse has not gone away yet: the card of what hangs there now would only be in the way.
    if (this.rests && Math.hypot(x - this.rests.x, y - this.rests.y) < RESTS * this.at.scale) {
      this.hover = -1;
      this.peek = false;
      return;
    }
    this.rests = null;
    this.mouse.x = x;
    this.mouse.y = y;
    this.hover = this.hit(x, y);
    this.peek = this.placeAt(x, y) === LAST && this.slots[LAST]!.id !== null;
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
      if (!byKey) this.rests = { ...this.mouse };
      this.hover = -1;
      return;
    }
    // No: it shakes its head, and the tag jumps.
    slot.swing.kick(15);
    slot.tag.kick(-46);
    slot.hop.kick(120);
    this.jolt.kick(9);
    this.asked = i;
    if (slot.offer && !slot.offer.affordable) this.onShort(slot.offer.price - this.money);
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
  /** Hook of the cheapest thing whose light is on, -1 = none. */
  get lit(): number {
    let best = -1;
    this.slots.forEach((s, i) => {
      if (s.can && !s.gone && s.offer && (best < 0 || s.offer.price < this.slots[best]!.offer!.price)) best = i;
    });
    return best;
  }
  /** Something shook the street: they all swing. */
  shake(k: number): void {
    this.slots.forEach((s, i) => {
      s.swing.kick(k * (0.8 + 0.5 * hash(i)));
      s.tag.kick(-k * 1.6 * (0.7 + 0.6 * hash(i + 4)));
    });
  }

  /** The seller comes up behind the thing on hook `i` (or the first there is), and speaks. */
  sell(say: () => void, i = this.slots.findIndex((s) => s.offer && !s.gone)): void {
    // Whoever is up already stays up and says the next thing.
    const up = this.seller.t < SELLS - 0.4;
    this.seller = { x: up ? this.seller.x : hookX(Math.max(0, i)) + TAG.x, t: up ? 0.2 : 0, say };
    for (const s of this.slots) if (s.offer) s.tag.kick(-26);
  }
  /** Over the head of the seller, while they are there. */
  get mouth(): { x: number; y: number } {
    return { x: this.at.x + this.seller.x * this.at.scale, y: this.at.y - (WALL.h + 60) * this.at.scale };
  }

  /** `money`: what has landed in the purse. */
  update(dt: number, m: HudModel, money = m.money): void {
    this.money = money;
    const early = this.seller.t < 0.26;
    this.seller.t += dt;
    // First they are up, then they speak.
    if (early && this.seller.t >= 0.26) this.seller.say();
    this.focusFor -= dt;
    if (this.focusFor <= 0) this.focus = -1;
    const next = this.slots[LAST]!.id;
    this.slots.forEach((s, i) => {
      const last = i === LAST;
      const offer = last ? null : (m.offers.find((o) => o.hook === i) ?? null);
      const id = last ? m.next : (offer?.id ?? null);
      // The bought one is gone, and maybe the same again hangs there now, one level up.
      const changed = id !== s.id || (s.gone && (offer?.owned ?? 0) !== (s.offer?.owned ?? 0));
      if (changed) {
        s.id = id;
        s.gone = false;
        s.offer = offer;
        s.moved = !this.fresh && offer && id === next ? 0 : 9;
        s.fresh = !this.fresh && offer?.owned === 0 ? NEW : 0;
        s.size.snap(this.fresh || s.moved === 0 ? 1 : 0);
        s.size.target = id ? 1 : 0;
        if (!this.fresh) {
          s.swing.snap(0);
          s.swing.kick(6);
          s.tag.kick(-10);
        }
        s.can = this.fresh && !!offer && offer.affordable && money >= offer.price;
        s.lit = s.can ? 1 : 0;
        s.news = 0;
        s.share = offer ? clamp01(money / offer.price) * (this.fresh ? 1 : 0.3) : 0;
      } else if (offer) s.offer = offer;
      const can = !!offer && offer.affordable && money >= offer.price;
      if (can && !s.can && s.moved > MOVES) {
        s.can = true;
        s.news = 1;
        s.due = 0;
        s.glint = 0;
        this.onLit(offer.id);
      } else if (!can) s.can = false;
      s.moved += dt;
      s.fresh -= dt;
      s.lit = clamp01(s.lit + (s.can && !s.gone ? dt : -dt) / 0.16);
      if (offer) s.share = approach(s.share, s.can ? 1 : Math.min(0.97, money / offer.price), 0.07, dt);
      const shown = last ? this.peek : i === this.hover || i === this.focus;
      s.turn = clamp01(s.turn + (shown && s.id && !s.gone ? dt : -dt * 1.3) / 0.17);
      if (shown) s.news = 0;
      if (shown && s.turn >= 1) s.fresh = Math.min(s.fresh, 0.5);
      // What is new and can be paid for cannot keep still.
      s.due -= dt;
      if (s.due < 0 && s.can && !s.gone) {
        s.due = s.news > 0 ? 0.85 : 3.4 + i * 0.3;
        s.swing.kick((s.news > 0 ? 9 : 2.2) * (hash(this.slots.length * i + s.swing.value) < 0.5 ? 1 : -1));
        s.tag.kick(s.news > 0 ? 22 : 5);
        if (s.news > 0) {
          s.hop.kick(-150);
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
    this.jolt.step(dt);
    const cheap = this.slots.some((o) => o.offer && !o.gone && o.offer.full > o.offer.price);
    this.sales = clamp01(this.sales + (cheap ? dt : -dt) / 0.3);
    const shows = this.guide >= 0 && !!this.slots[this.guide]?.can && !this.slots[this.guide]!.gone && this.hover < 0;
    if (shows) this.handAt = this.guide;
    this.hand = clamp01(this.hand + (shows ? dt : -dt) / 0.25);
    this.taught = this.hand > 0 ? this.taught + dt : 0;
    for (const f of this.flights) {
      const was = f.t;
      f.t += dt;
      if (was < FLY && f.t >= FLY) {
        f.done();
        const word = DOES[f.id];
        if (word) this.told.push({ word, t: 0, to: f.to });
      }
    }
    let j = 0;
    for (const f of this.flights) if (f.t < FLY + 0.3) this.flights[j++] = f;
    this.flights.length = j;
    for (const o of this.told) o.t += dt;
    j = 0;
    for (const o of this.told) if (o.t < TELLS) this.told[j++] = o;
    this.told.length = j;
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
    const spot = (i: number) => ({ x: this.at.x + hookX(i) * s, y: this.at.y, sx: s });
    this.slots.forEach((slot, i) => {
      if (i === LAST) return;
      if (slot.lit < 1) b.pic(art.pic.dim!, spot(i));
      if (slot.lit > 0) b.pic(art.pic.lit!, spot(i), slot.lit);
      b.pic(art.pic.post!, { ...spot(i), x: this.at.x + (hookX(i) + PLACE.from + WALL.step - 3) * s });
    });
    b.pic(art.pic.pole!, { x: this.at.x, y: this.at.y, sx: s });
    // All of them in letters of one size, as large as the longest allows.
    const words = this.slots.map((slot, i) => (i === LAST ? SHOP.next : slot.id && !slot.gone ? (DOES[slot.id] ?? '') : ''));
    const size = Math.floor(words.reduce((n, w, i) => (i === LAST || !w ? n : Math.min(n, (SIGN * SIGN_ROOM) / widthOf(w, SIGN, 'Tabela Display'))), SIGN) * 2) / 2;
    this.slots.forEach((slot, i) => {
      // Over its place: the key, and what it does.
      const word = words[i]!;
      const lit = slot.can && !slot.gone;
      const to = i === LAST ? PLACE.last : PLACE.to;
      const sign = prints.get(`sign:${i}:${word}:${lit}:${size}`, [PLACE.from - 2, -WALL.h, to + 3, -WALL.body + 4], (p) => paintSign(p, i === LAST ? '' : `${i + 1}`, word, to, lit, size), this.crisp);
      t.pic(sign, spot(i));
    });
    this.slots.forEach((slot, i) => {
      const { id, offer } = slot;
      if (!id || slot.gone) return;
      // The new one swings over from the last hook.
      const come = smooth(clamp01(slot.moved / MOVES));
      const hx = this.at.x + lerp(hookX(LAST), hookX(i), come) * s;
      const hy = this.at.y + (HOOK_Y - 70 * Math.sin(come * Math.PI)) * s;
      const grow = Math.max(0, slot.size.value);
      // It swings, but never as far as its neighbours.
      const a = 0.16 * Math.tanh(slot.swing.value * 0.4) + 0.5 * Math.sin(come * Math.PI);
      const k = PART * s * grow;
      const y = hy + slot.hop.value * s;
      const place = { x: hx, y, rot: a, sx: k * (i === this.hover ? 1.07 : 1) };
      if (i === this.focus) b.pic(art.pic.ring!, { x: hx - Math.sin(a) * 38 * s, y: y + 38 * s, rot: 0.06 * Math.sin(desk.time * 5), sx: 0.66 * s * (0.98 + 0.03 * Math.sin(desk.time * 9)) });
      const pic = (kind: string) => art.pic[`${kind}:${id}`] ?? art.pic[`${kind}:`]!;
      if (!offer) {
        // What follows: an outline, and how many people it takes; or a question.
        b.pic(pic('dark'), { ...place, sx: k * 0.86 });
        const plate = prints.get(`next:${id}:${m1(this.nextAt)}`, [-54, -32, 56, 10], (p) => paintNext(p, this.nextAt), this.crisp);
        t.pic(plate, { x: this.at.x + (hookX(i) + 6) * s, y: this.at.y - 13 * s, sx: s * (1 + 0.05 * Math.sin(desk.time * 1.7)) });
        return;
      }
      const have = slot.can && slot.share > 0.985 ? 1 : slot.share;
      if (have < 1) b.pic(pic('pale'), place);
      if (have > 0.01) {
        // From the foot of the drawing, not of its box.
        const [, y0, , y1] = HANG;
        const line = lerp(118, 14, have);
        b.pic(have >= 1 ? pic('hang') : slice(pic('hang'), (line - y0) / (y1 - y0), 1), place);
      }
      if (slot.glint < 0.6) {
        const u = slot.glint / 0.6;
        for (let n = 0; n < 7; n++) {
          const w = n * 0.9 + 0.5;
          b.pic(art.pic.glint!, { x: hx + (58 + Math.cos(w) * (60 + 40 * u)) * s, y: y + (36 + Math.sin(w) * (30 + 22 * u)) * s, rot: u * 2, sx: s * Math.sin(u * Math.PI) });
        }
      }
      if (come >= 1) this.drawTag(desk, slot, offer, hx + TAG.x * s, hy + (TAG.y + slot.hop.value * 0.3) * s, s * grow);
      const off = offer.full > offer.price ? `-${Math.round((1 - offer.price / offer.full) * 100)}%` : slot.fresh > 0 && come >= 1 ? SHOP.fresh : '';
      if (off) {
        const big = s * grow * (1 + 0.06 * Math.sin(desk.time * 5));
        const [ox, oy] = [hx - 21 * s, hy + 66 * s];
        const rot = -0.16 + 0.05 * Math.sin(desk.time * 2.4 + i);
        b.pic(art.pic.star!, { x: ox, y: oy, rot, sx: big * 0.47 });
        t.pic(prints.get(`off:${off}`, [-34, -26, 36, 12], (p) => void p.text(off, 0, 0, off === SHOP.fresh ? 21 : 19, PAPER, { outline: 2.6 }), this.crisp), { x: ox, y: oy + 7 * s, rot, sx: big });
      }
    });
    this.drawSale(desk);
    this.drawHand(desk);
    this.card = null;
    this.slots.forEach((slot, i) => {
      if (slot.turn > 0.5 && (slot.offer || i === LAST)) this.drawCard(desk, slot.offer, i, smooth((slot.turn - 0.5) * 2));
    });
    this.drawTold(desk);
    this.drawFlights(desk);
  }
  /** So many at once make the next thing come, null = something else does. */
  nextAt: number | null = null;

  /** The price tag, beside its part: with a patch to press as soon as the purse is full enough, and until then how full it is. */
  private drawTag(desk: Desk, slot: Slot, offer: OfferView, x: number, y: number, s: number): void {
    const { back: b, backPrint: t, art, prints } = desk;
    const w = 0.05 * Math.tanh(slot.tag.value * 0.5);
    b.ribbon([x + 3 * s, y, x - 12 * s, y - 12 * s, x - (TAG.x - 4) * s, y - (TAG.y - 2) * s], 1.8 * s, INK);
    b.pic(art.pic.tag!, { x, y, rot: w, sx: s });
    const put = (lx: number, ly: number): [number, number] => [x + lx * s * Math.cos(w) - ly * s * Math.sin(w), y + lx * s * Math.sin(w) + ly * s * Math.cos(w)];
    const price = prints.get(`price:${offer.price}`, [-56, -40, 56, 10], (p) => {
      const text = offer.price < 1e6 ? commas(offer.price) : short(offer.price);
      p.text(text, 0, 0, Math.min(42, (32 * TAG.wide) / widthOf(text, 32, 'Tabela Display')), INK);
    }, this.crisp);
    const [px, py] = put(TAG.mid, -6);
    t.pic(price, { x: px, y: py, rot: w, sx: s });
    if (slot.can) {
      const hot = this.slots[this.hover] === slot;
      const beat = 1 + (hot ? 0.08 : 0.035 * Math.max(0, Math.sin(desk.time * 5))) - (this.hand > 0.5 && this.slots[this.handAt] === slot ? 0.1 * this.tap : 0);
      const [bx, by] = put(TAG.mid + 1, 21);
      const word = BUTTON.buy.toUpperCase();
      t.pic(prints.get(`buy:${hot}`, [-54, -20, 56, 22], (p) => {
        p.solid(poly(-49, -15, 49, -16, 50, 15, -48, 16), hot ? INK : TOMATO, 4.4, { shade: 0 }).text(word, 0, 11, 31, hot ? SUNFLOWER : PAPER);
      }, this.crisp), { x: bx, y: by, rot: w, sx: s * beat });
      return;
    }
    // How far the purse goes: a tube that fills with gold.
    const at = (u: number): [number, number] => put(lerp(24, 110, u), 21);
    const [from, to] = [at(0), at(1)];
    b.ribbon([...from, ...to], 11 * s, INK);
    b.disc(...to, 11 * s, INK);
    b.ribbon([...from, ...to], 7.4 * s, mix(PAPER, INK, 0.3));
    b.disc(...to, 7.4 * s, mix(PAPER, INK, 0.3));
    const full = clamp01(slot.share);
    if (full > 0.02) {
      const head = at(full * 0.97);
      b.ribbon([...from, ...head], 7.4 * s, SUNFLOWER);
      b.disc(...head, 7.4 * s, SUNFLOWER);
    }
    b.pic(art.pic.coin!, { x: from[0], y: from[1], sx: 0.56 * s });
  }

  /** 1 = the showing hand touches the tag. */
  private get tap(): number {
    const u = (this.taught % TAP) / TAP;
    return u > 0.4 && u < 0.62 ? Math.sin(((u - 0.4) / 0.22) * Math.PI) : 0;
  }
  /** A small hand comes from below, touches the patch, and coins hop out of the purse over all of it: so it is done, and every word stays free. */
  private drawHand(desk: Desk): void {
    if (this.hand <= 0) return;
    const { front: b, art } = desk;
    const s = this.at.scale;
    const u = (this.taught % TAP) / TAP;
    const tx = this.at.x + (hookX(this.handAt) + TAG.x + 104) * s;
    const ty = this.at.y + (HOOK_Y + TAG.y + 30) * s;
    // Away, there, away.
    const near = u < 0.4 ? smooth(u / 0.4) : u < 0.62 ? 1 : 1 - smooth((u - 0.62) / 0.38);
    const far = (1 - near) * 40 + (1 - this.hand) * 60;
    if (u > 0.5 && u < 0.98) {
      for (let i = 0; i < 3; i++) {
        const k = clamp01((u - 0.5 - i * 0.05) / 0.36);
        if (k <= 0 || k >= 1) continue;
        const e = smooth(k);
        // First along, high over the names, then straight down on its own patch.
        const along = smooth(clamp01(k / 0.8));
        b.pic(art.pic.coin!, { x: lerp(this.till.x, tx - 40 * s, along), y: lerp(this.till.y, ty + 20 * s, e) - Math.sin(k * Math.PI) * 210 * s, rot: k * 5, sx: 0.66 * s * (0.4 + 0.6 * Math.abs(Math.cos(k * 8 + i))), sy: 0.66 * s });
      }
    }
    b.pic(art.pic.finger!, { x: tx + far * 0.4 * s, y: ty + far * s, rot: -0.42, sx: 0.92 * s * this.hand });
  }

  /** Why all prices are down, and until when: a board on the rail, as long as it is so. */
  private drawSale(desk: Desk): void {
    this.sale = null;
    if (this.sales <= 0) return;
    const { back: b, backPrint: t, prints } = desk;
    const s = this.at.scale;
    const half = widthOf(SHOP.sale, 27, 'Tabela Display') / 2 + 16;
    const up = outBack(this.sales, 1.5);
    const x = this.at.x + (WALL.w / 2 - half - 12) * s;
    const y = this.at.y - (WALL.h + 26 * up - 20 * (1 - up)) * s;
    for (const dx of [-0.6, 0.6]) b.ribbon([x + half * dx * s, y, x + half * dx * s, this.at.y - (WALL.h - 8) * s], 7 * s, INK);
    t.pic(prints.get('sale', [-half - 8, -30, half + 12, 28], (p) => {
      p.solid(poly(-half, -20, half, -21, half + 2, 19, -half - 1, 20), TOMATO, 5, { shade: 0 }).text(SHOP.sale, 0, 9.5, 27, PAPER);
    }, this.crisp), { x, y, rot: 0.012 * Math.sin(desk.time * 2.1), sx: s });
    this.sale = { x: x - (half + 8) * s, y: y - 24 * s, width: (2 * half + 16) * s, height: 48 * s };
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

  /** Large, over the rail: what the part is, and what to do to get it. The other prices stay in sight. */
  private drawCard(desk: Desk, offer: OfferView | null, i: number, u: number): void {
    const s = this.at.scale;
    const card = offer ? cardOf(offer, i, this.slots[i]!.can, this.money) : nextCard(this.nextAt);
    const { wide, high } = card;
    const pic = desk.prints.get(card.key, [-wide / 2 - 10, -high - 12, wide / 2 + 14, 12], card.paint, this.crisp);
    const half = (wide / 2) * s;
    const hx = this.at.x + (hookX(i) + (offer ? 50 : 0)) * s;
    const x = Math.max(this.view.x + half + 14 * s, this.at.x - (WALL.w / 2 + 40) * s + half, Math.min(this.at.x + (WALL.w / 2 + 40) * s - half, hx));
    const y = this.at.y - (WALL.h + 16) * s;
    this.card = { x: x - half - 8 * s, y: y - (high + 8) * s, width: 2 * half + 20 * s, height: (high + 16) * s };
    // Its string goes down to the hook.
    desk.front.ribbon([x + (hx - x) * 0.6, y - 12 * s, hx, this.at.y - (WALL.h - 6) * s], 2.2 * s, INK);
    const k = outBack(u, 1.4);
    desk.frontPrint.pic(pic, { x: lerp(hx, x, u), y: y + 30 * (1 - u) * s, rot: 0.006 * Math.sin(desk.time * 2.3) + 0.12 * (1 - u) + 0.03 * this.jolt.value, sx: s * Math.max(0.03, k), sy: s * lerp(0.6, 1, k) });
  }

  /** Where it has been bolted on hangs for a moment what it is good for. */
  private drawTold(desk: Desk): void {
    const s = this.at.scale;
    const { view } = this;
    this.tells.length = 0;
    for (const o of this.told) {
      const goal = o.to();
      const half = widthOf(o.word, 40, 'Tabela Display') / 2 + 26;
      const pic = desk.prints.get(`told:${o.word}`, [-half - 10, -36, half + 14, 36], (p) => {
        p.solid(poly(-half, -27, half, -29, half + 3, 26, -half + 2, 28), SUNFLOWER, 6, { shade: 0 }).text(o.word, 0, 14, 40, INK);
      }, this.crisp);
      const up = outBack(clamp01(o.t / 0.3), 1.8) * (1 - smooth(clamp01((o.t - TELLS + 0.25) / 0.25)));
      if (up <= 0.02) continue;
      const x = Math.max(view.x + (half + 16) * s, Math.min(view.x + view.width - (half + 16) * s, goal.x));
      const y = Math.max(view.y + 60 * s, goal.y - 118 * s - 10 * Math.sin(Math.min(1, o.t / TELLS) * Math.PI) * s);
      this.tells.push({ x: x - (half + 14) * s, y: y - 44 * s, width: (2 * half + 28) * s, height: 88 * s });
      desk.front.ribbon([goal.x, goal.y, lerp(goal.x, x, 0.6), y], [2 * s * up, 5 * s * up], INK);
      desk.front.disc(goal.x, goal.y, 8 * s * up, INK);
      desk.frontPrint.pic(pic, { x, y, rot: 0.04 * Math.sin(o.t * 5), sx: s * up });
    }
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

const m1 = (n: number | null): string => (n === null ? '?' : `${n}`);

/** A key as on a keyboard. (x, y) is its middle. */
function paintKey(p: Painter, key: string, x: number, y: number, size: number): void {
  const r = size / 2;
  p.solid(poly(x - r, y - r, x + r, y - r, x + r, y + r + 3, x - r, y + r + 3), mix(PAPER, INK, 0.45), 3.4, { shade: 0, slip: 0 });
  p.fill(poly(x - r, y - r, x + r, y - r, x + r, y + r - 1, x - r, y + r - 1), PAPER, { slip: 0, under: null }).text(key, x, y + size * 0.36, size, INK);
}

/** Over a place: its key, and what the thing does. `x1` = the right end of the place. */
function paintSign(p: Painter, key: string, word: string, x1: number, lit: boolean, most: number): void {
  const x0 = PLACE.from;
  p.fill(poly(x0, -WALL.h + 5, x1, -WALL.h + 5, x1, -WALL.body - 1, x0, -WALL.body - 1), lit ? SUNFLOWER : DARK, { slip: 0 });
  const from = key ? x0 + 36 : x0 + 6;
  if (key) paintKey(p, key, x0 + 18, -120.5, 23);
  if (!word) return;
  const wide = x1 - 6 - from;
  const size = Math.min(most, (most * wide) / widthOf(word, most, 'Tabela Display'));
  p.text(word, key ? from : (x0 + x1) / 2, -119 + size * 0.35, size, lit ? INK : PAPER, { align: key ? 'left' : 'center' });
}

/** Under what follows: a head, and how many of them it takes. */
function paintNext(p: Painter, at: number | null): void {
  const text = at === null ? '?' : commas(at);
  const size = Math.min(29, (29 * 54) / widthOf(text, 29, 'Tabela Display'));
  const w = widthOf(text, size, 'Tabela Display');
  const icon = at === null ? 0 : 24;
  const x = -(w + icon) / 2;
  p.solid(poly(x - 9, -25, -x + 9, -26, -x + 9, 5, x - 9, 6), PAPER, 4, { shade: 0 });
  if (icon) paintHead(p, x + 8, 0);
  p.text(text, x + icon, 0, size, INK, { align: 'left' });
}
/** One passenger, as a sign. The origin is the middle of the foot. */
function paintHead(p: Painter, x: number, y: number): void {
  p.blot(ell(x, y - 14.5, 6.4)).blot([x - 9.5, y + 1, x - 9.5, y + 1, x - 8.5, y - 5, x, y - 8, x + 8.5, y - 5, x + 9.5, y + 1, x + 9.5, y + 1]);
}

interface Card {
  key: string;
  wide: number;
  high: number;
  paint: (p: Painter) => void;
}

function cardOf(o: OfferView, i: number, can: boolean, money: number): Card {
  const [head, body] = [38, 29];
  // Low and wide: it lies over the skirt of the bus and leaves the people alone.
  const lines = wrap(o.about, 600, body);
  // Before the joke, what it is good for.
  const does = EFFECT[o.id] ?? DOES[o.id] ?? '';
  const top = does ? 40 : 0;
  const off = o.full > o.price;
  const rows = lines.length + (off ? 1 : 0);
  // The price again, because the hand lies over the tag.
  const num = (n: number): string => (n < 1e6 ? commas(n) : short(n));
  const price = num(o.price);
  const missing = Math.max(1, Math.ceil(o.price - money));
  const last = can ? SHOP.click : SHOP.need(num(missing));
  const full = off ? num(o.full) : '';
  const was = off ? widthOf(full, 30, 'Tabela Display') + 22 : 0;
  const wide = Math.max(widthOf(o.name, head, 'Tabela Display') + widthOf(price, 42, 'Tabela Display') + was + 84 + 13 * Math.min(8, o.owned), widthOf(last, 30, 'Tabela Display') + 140, off ? widthOf(SHOP.why, body) : 0, does ? widthOf(does, 30, 'Tabela Display') + 30 : 0, ...lines.map((l) => widthOf(l, body))) + 48;
  const step = body * 1.2;
  const high = 58 + top + rows * step + 50;
  return {
    key: `card:${o.id}:${o.owned}:${full}:${price}:${last}`, wide, high,
    paint: (p) => {
      const x = wide / 2;
      const s = [-x, -high + 20, -x + 16, -high, -x + 16, -high, x - 16, -high - 2, x - 16, -high - 2, x, -high + 18, x, -high + 18, x - 2, 2, x - 2, 2, -x + 1, 0, -x + 1, 0];
      p.solid(s, can ? SUNFLOWER : PAPER, 6, { shade: 0 });
      p.text(o.name, -x + 22, -high + 44, head, INK, { align: 'left' }).text(price, x - 52, -high + 46, 42, INK, { align: 'right' });
      paintCoin(p, x - 32, -high + 31, 15);
      if (does) {
        const w = widthOf(does, 30, 'Tabela Display');
        p.fill(poly(-x + 14, -high + 58, -x + 34 + w, -high + 57, -x + 36 + w, -high + 94, -x + 13, -high + 95), mix(TURQUOISE, INK, 0.12), { slip: 0, under: null }).text(does, -x + 22, -high + 86, 30, PAPER, { align: 'left' });
      }
      lines.forEach((l, n) => p.text(l, -x + 22, -high + 80 + top + n * step, body, INK, { font: 'Tabela Text', align: 'left' }));
      if (off) {
        // What it cost before, and why it does not any more.
        const at = x - 64 - widthOf(price, 42, 'Tabela Display');
        const w = widthOf(full, 30, 'Tabela Display');
        p.text(full, at, -high + 43, 30, INK, { align: 'right' }).line([at - w - 6, -high + 40, at + 5, -high + 26], 5, { color: TOMATO, ends: [0.8, 0.5] });
        p.text(SHOP.why, -x + 22, -high + 80 + top + lines.length * step, body, TOMATO, { font: 'Tabela Text', align: 'left' });
      }
      // One dot for each one that is on the bus already.
      const from = x - 70 - widthOf(price, 42, 'Tabela Display') - was;
      for (let n = 0; n < Math.min(8, o.owned); n++) p.solid(ell(from - n * 13, -high + 32, 5), TOMATO, 3, { shade: 0, slip: 0 });
      // What to do now.
      p.fill(poly(-x + 6, -46, x - 6, -46, x - 6, -4, -x + 5, -5), can ? TOMATO : DARK, { slip: 0, under: null });
      const y = -14;
      if (can) {
        paintMouse(p, -x + 36, -25);
        paintKey(p, `${i + 1}`, x - 36, -26, 26);
      } else paintCoin(p, -x + 36, -25, 14);
      p.text(last, -x + 62, y, 30, PAPER, { align: 'left' });
    },
  };
}

function nextCard(at: number | null): Card {
  const text = at === null ? SHOP.later : SHOP.at(commas(at));
  const wide = widthOf(text, 32, 'Tabela Display') + 56;
  return {
    key: `next card:${text}`, wide, high: 58,
    paint: (p) => {
      const x = wide / 2;
      p.solid(poly(-x, -58, x, -59, x - 1, 1, -x + 1, 0), PAPER, 6, { shade: 0 }).text(text, 0, -18, 32, INK);
    },
  };
}

function paintCoin(p: Painter, x: number, y: number, r: number): void {
  p.solid(ell(x, y, r), SUNFLOWER, 4, { shade: 0, slip: 0 }).line(ell(x, y, r * 0.55), 2.6, { closed: true, press: 0, color: mix(SUNFLOWER, INK, 0.4) });
}
/** A mouse with its left button pressed. (x, y) is its middle. */
function paintMouse(p: Painter, x: number, y: number): void {
  const s = [x - 11, y - 6, x - 8, y - 14, x, y - 16, x + 8, y - 14, x + 11, y - 6, x + 11, y + 8, x + 6, y + 15, x, y + 16, x - 6, y + 15, x - 11, y + 8];
  p.solid(s, PAPER, 3.6, { shade: 0, slip: 0 });
  p.fill([x - 9, y - 4, x - 9, y - 4, x - 9, y - 6, x - 6, y - 12, x - 1, y - 14, x - 1, y - 14, x - 1, y - 4, x - 1, y - 4], SUNFLOWER, { slip: 0, under: null });
  p.line([x, y - 15, x, y - 3], 2.6, { press: 0 }).line([x - 10, y - 3, x + 10, y - 3], 2.6, { press: 0 });
}
