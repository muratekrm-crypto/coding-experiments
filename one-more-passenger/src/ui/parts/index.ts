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
  const a = boltOf(id)?.anchor ?? slot;
  return (ANCHORS as readonly string[]).includes(a) ? (a as Anchor) : null;
}

interface Bolted {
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
}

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
  private readonly textures = new Map<string, Texture>();

  constructor(private readonly art: UiArt) {}

  /** A picture of a part as a sprite: `hang` as on the hook (origin = hook), `bolt` as on the bus (origin = anchor). */
  sprite(id: string, how: 'hang' | 'bolt'): Sprite {
    const pic = this.art.pic[`${how}:${id}`] ?? this.art.pic[`${how}:`]!;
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
    const entry: Bolted = { holder, sprite, swing: b.swing ? new Spring(0, { freq: 1.25, damping: 0.1 }) : null, jolt: new Spring(0, { freq: 6, damping: 0.2 }), sx: sprite.scale.x, sy: sprite.scale.y, x: 0, y: 0, seen: false };
    entry.jolt.kick(14);
    this.list.push(entry);
    return () => {
      off();
      const i = this.list.indexOf(entry);
      if (i >= 0) this.list.splice(i, 1);
      holder.destroy({ children: true });
    };
  }

  update(dt: number): void {
    for (const e of this.list) {
      const { x, y } = e.holder.position;
      if (e.swing) {
        // What hangs on a string lags behind.
        if (e.seen) e.swing.kick(Math.max(-3, Math.min(3, (x - e.x) * 0.09)));
        e.swing.step(dt);
        e.sprite.rotation = Math.max(-0.9, Math.min(0.9, e.swing.value));
      }
      e.jolt.step(dt);
      const k = 1 + e.jolt.value * 0.12;
      e.sprite.scale.set(e.sx * k, e.sy * (2 - k));
      e.x = x;
      e.y = y;
      e.seen = true;
    }
  }
}
