import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { Spring } from '../../engine/spring.ts';
import { ANCHORS, type Anchor, type BusView } from '../../render/bus.ts';
import type { UiArt } from '../art.ts';
import { PARCEL, PICTURES, type Bolt } from './pictures.ts';

/** Ids that have a picture of their own. Everything else comes as a parcel. */
export const DRAWN: readonly string[] = Object.keys(PICTURES);

/** Parts whose effect the bus or the hand show by themselves: nothing is bolted on. */
export const boltOf = (id: string): Bolt | null => (PICTURES[id] ?? PARCEL).bolt;

/** The anchor for a part: the slot of the data, unless the picture knows better. null = not on the bus: it belongs to the hand. */
export function anchorOf(id: string, slot: string): Anchor | null {
  const a = boltOf(id)?.anchor ?? PICTURES[id]?.into ?? slot;
  return (ANCHORS as readonly string[]).includes(a) ? (a as Anchor) : null;
}

/** What the game does with a part that is bolted on: moves it, turns it, makes it larger, lets it lose its colour. */
export interface Act {
  /** From its place, in the units of the bus. */
  x: number;
  y: number;
  /** About its anchor. */
  turn: number;
  grow: number;
  /** 0xffffff = as painted. */
  tint: number;
}

interface Bolted {
  id: string;
  act: Act;
  /** The middle of the picture, from the anchor. */
  mid: { x: number; y: number };
  holder: Container;
  sprite: Sprite;
  swing: Spring | null;
  jolt: Spring;
  /** Scale at rest: the texture has more pixels than units. */
  sx: number;
  sy: number;
  x: number;
  y: number;
  seen: boolean;
  onCab: boolean;
  /** Torn off by a burst: how far from its place, in the units of the bus, and how it flies. */
  off: { x: number; y: number; vx: number; vy: number; turn: number; spin: number; home: number; from: { x: number; y: number; turn: number } } | null;
}

/** The street, for what lies in it. */
const GROUND = -12;
const HOME = 0.24;
/** Nobody has picked it up yet. */
const LIES = -99;

/**
 * Parts on the bus. They share one texture, so all that lie on one side of the people are one draw call.
 *
 *   const off = hud.bolted.bolt(bus, 'megaphone', 'cab.roof');   // PartDef.slot
 *   hud.bolted.update(dt);                                       // after bus.update; the Hud does it
 *
 * ATTACH (T17): on a new or loaded game call `bolt` for every part in `state.parts`; on 'bought' at the clank of `hud.purchase`.
 */
export class PartsOnBus {
  private readonly list: Bolted[] = [];
  /** The same as `BusView.unit`: places are told in the units of those who ask. */
  unit = 1;
  private readonly textures = new Map<string, Texture>();

  constructor(private readonly art: UiArt) {}

  /** A picture of a part as a sprite: `hang` as on the hook (origin = hook), `bolt` as on the bus (origin = anchor), `free` as it stands about somewhere else. */
  sprite(id: string, how: 'hang' | 'bolt' | 'free'): Sprite {
    const pic = this.art.pic[`${how}:${id}`] ?? this.art.pic[`${how}:`] ?? this.art.pic['bolt:']!;
    const key = `${how}:${id}`;
    const [x0, y0, x1, y1] = pic.box;
    let t = this.textures.get(key);
    if (!t) {
      const { width, height } = this.art.source;
      const [u0, v0, u1, v1] = pic.uv;
      t = new Texture({ source: this.art.source, frame: new Rectangle(u0 * width, v0 * height, (u1 - u0) * width, (v1 - v0) * height) });
      this.textures.set(key, t);
    }
    const s = new Sprite(t);
    s.anchor.set(-x0 / (x1 - x0), -y0 / (y1 - y0));
    s.setSize(x1 - x0, y1 - y0);
    return s;
  }

  /** Where a part will sit, in the units of the bus: the middle of its picture. It flies there. null = to the hand, not to the bus. */
  spot(bus: BusView, id: string, slot: string): { x: number; y: number } | null {
    const anchor = anchorOf(id, slot);
    if (!anchor) return null;
    const { x, y, angle } = bus.spot(anchor);
    const b = boltOf(id);
    if (!b) return { x, y };
    const [mx, my] = [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2];
    const a = (b.turn ?? true) ? angle : 0;
    // On the belly parts grow almost as fast as people do.
    return { x: x + mx * Math.cos(a) - my * Math.sin(a), y: y + mx * Math.sin(a) + my * Math.cos(a) };
  }

  /** Bolt it on. `slot` from the data. Returns "take it off", or null when there is nothing to bolt. */
  bolt(bus: BusView, id: string, slot: string): (() => void) | null {
    const anchor = anchorOf(id, slot);
    const b = boltOf(id);
    if (!anchor || !b) return null;
    const sprite = this.sprite(id, 'bolt');
    const holder = new Container({ label: `part ${id}`, children: [sprite] });
    const off = bus.attach(holder, anchor, { behind: b.behind ?? false, turn: b.turn ?? true });
    const entry: Bolted = {
      id, act: { x: 0, y: 0, turn: 0, grow: 1, tint: 0xffffff }, mid: { x: (b.box[0] + b.box[2]) / 2, y: (b.box[1] + b.box[3]) / 2 }, holder, sprite, swing: b.swing ? new Spring(0, { freq: 1.25, damping: 0.1 }) : null, jolt: new Spring(0, { freq: 6, damping: 0.2 }), sx: sprite.scale.x, sy: sprite.scale.y, x: 0, y: 0, seen: false, onCab: /^(cab|bumper|whistle)/.test(anchor), off: null,
    };
    entry.jolt.kick(14);
    this.list.push(entry);
    return () => {
      off();
      const i = this.list.indexOf(entry);
      if (i >= 0) this.list.splice(i, 1);
      holder.destroy({ children: true });
    };
  }

  /** For whoever wants to move a part that is on the bus. null = it is not, or has just been torn off. */
  act(id: string): Act | null {
    const e = this.list.find((b) => b.id === id);
    return e && !e.off ? e.act : null;
  }
  /** It does its work: a hop, as strong as `k`. */
  hop(id: string, k = 1): void {
    this.list.find((b) => b.id === id)?.jolt.kick(10 * k);
  }
  /** The middle of its picture as it is now, in the units of the bus. */
  middle(id: string): { x: number; y: number } | null {
    const e = this.list.find((b) => b.id === id);
    if (!e || e.off) return null;
    const a = e.holder.rotation + e.sprite.rotation;
    const [k, u] = [e.holder.scale.x, this.unit];
    const [x, y] = [e.act.x + e.mid.x * Math.cos(a) - e.mid.y * Math.sin(a), e.act.y + e.mid.x * Math.sin(a) + e.mid.y * Math.cos(a)];
    return { x: (e.holder.x + k * x) * u, y: (e.holder.y + k * y) * u };
  }

  /** A burst tears off all that was bolted to the belly. It flies, falls and lies in the street until `gather`. `x, y` = the middle of the belly. */
  scatter(x: number, y: number): void {
    this.list.forEach((e, i) => {
      if (e.onCab) return;
      const own = (k: number): number => ((i * 0.618034 + k * 0.754877) % 1) * 2 - 1;
      const [dx, dy] = [e.holder.x * this.unit - x, e.holder.y * this.unit - y];
      const d = Math.hypot(dx, dy) || 1;
      e.off = { x: 0, y: 0, vx: (dx / d) * 620 + 260 * own(1), vy: (dy / d) * 420 - 820 - 260 * own(2), turn: 0, spin: 7 * own(3), home: LIES, from: { x: 0, y: 0, turn: 0 } };
    });
  }
  /** So many still lie in the street, or are on their way back. */
  get loose(): number {
    return this.list.reduce((n, e) => n + (e.off ? 1 : 0), 0);
  }
  /** Everything is picked up and bolted on again, one after the other. `clank` runs as each one hits the metal. */
  gather(clank: (x: number, y: number) => void = () => {}): void {
    this.clank = clank;
    let i = 0;
    // However many there are, all of them are back before the next one is at the door.
    const gap = Math.min(0.05, 1.1 / Math.max(1, this.loose));
    for (const e of this.list) {
      if (!e.off) continue;
      e.off.home = -gap * i++;
      e.off.from = { x: e.off.x, y: e.off.y, turn: e.off.turn };
    }
  }
  private clank: (x: number, y: number) => void = () => {};

  private fly(e: Bolted, dt: number): void {
    const o = e.off!;
    if (this.gathering(o)) {
      o.home += dt;
      const u = Math.max(0, Math.min(1, o.home / HOME));
      const k = 1 - u * u;
      o.x = o.from.x * k;
      o.y = o.from.y * k - 260 * Math.sin(u * Math.PI);
      o.turn = o.from.turn * k;
      if (u >= 1) {
        e.off = null;
        e.jolt.kick(14);
        e.sprite.position.set(0, 0);
        e.sprite.rotation = 0;
        this.clank(e.holder.x * this.unit, e.holder.y * this.unit);
        return;
      }
    } else {
      o.vy += 2600 * dt;
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.turn += o.spin * dt;
      const low = (GROUND - e.holder.y) / e.holder.scale.y;
      if (o.y > low) {
        o.y = low;
        o.vy *= -0.34;
        if (Math.abs(o.vy) < 90) o.vy = 0;
        o.vx *= 0.6;
        o.spin *= 0.5;
      }
    }
    // The holder is turned with the metal; the street is not.
    const a = -e.holder.rotation;
    e.sprite.position.set(o.x * Math.cos(a) - o.y * Math.sin(a), o.x * Math.sin(a) + o.y * Math.cos(a));
    e.sprite.rotation = o.turn;
  }
  private gathering(o: NonNullable<Bolted['off']>): boolean {
    return o.home > LIES;
  }

  update(dt: number): void {
    for (const e of this.list) {
      if (e.off) {
        this.fly(e, dt);
        continue;
      }
      const { x, y } = e.holder.position;
      const { act } = e;
      let turn = act.turn;
      if (e.swing) {
        // What hangs on a string lags behind.
        if (e.seen) e.swing.kick(Math.max(-3, Math.min(3, (x - e.x) * 0.09)));
        e.swing.step(dt);
        turn += Math.max(-0.9, Math.min(0.9, e.swing.value));
      }
      e.sprite.rotation = turn;
      e.sprite.position.set(act.x, act.y);
      e.sprite.tint = act.tint;
      e.jolt.step(dt);
      const k = 1 + e.jolt.value * 0.12;
      e.sprite.scale.set(e.sx * k * act.grow, e.sy * (2 - k) * act.grow);
      e.x = x;
      e.y = y;
      e.seen = true;
    }
  }
}
