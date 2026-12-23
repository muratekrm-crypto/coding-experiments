import { Spring } from '../../engine/spring.ts';
import type { InkBatch } from '../ink.ts';
import { dice } from './bean.ts';
import { MOST, packed, slotOf } from './stack.ts';
import { tumble } from './react.ts';
import type { Here, Realm } from './types.ts';

/** How many ways of wrapping there are, and the size of a parcel in its own units: see `paintParcels`. */
export const PARCELS = 5;
export const PARCEL = { w: 104, h: 74 } as const;
/** Height of the cart's bed. */
const BED = 30;

/**
 * The parcels of the whole act, on a cart that keeps up with the bus on its own road in the background: so it is in the picture at every
 * stop, and nobody has to see it twice.
 */
export class Pile {
  /** How far it lags behind while the bus drives. */
  private readonly lag = new Spring(0, { freq: 0.8, damping: 0.42 });
  /** Pressed by what has just landed, 0 = at rest. */
  private readonly squash = new Spring(0, { freq: 3.4, damping: 0.24 });
  private roll = 0;
  x = 0;

  constructor(private readonly at: Realm['pile']) {}

  /** `home` = where it belongs, in units of the town. */
  step(dt: number, speed: number, home: number): void {
    const was = this.x;
    this.lag.target = -170 * speed;
    this.lag.step(dt);
    this.squash.step(dt);
    this.x = home + this.lag.value;
    this.roll += (this.x - was + speed * dt * 900) / 22;
  }
  land(): void {
    this.squash.kick(-2.6);
  }

  /** Scale of one parcel in a pile of n. */
  size(n: number): number {
    return this.at.size * packed(n);
  }
  /** The foot of parcel number i of n, in units of the town. */
  spot(i: number, n: number): { x: number; y: number } {
    const s = this.size(n);
    const { x, row } = slotOf(i);
    return { x: this.x + x * PARCEL.w * s, y: this.at.y - BED - row * PARCEL.h * s };
  }
  get floor(): number {
    return this.at.y;
  }

  draw(b: InkBatch, h: Here, n: number): void {
    const { pics, body, time } = h;
    const shown = Math.min(n, MOST);
    const s = this.size(shown);
    const jump = tumble(body.since, this.x - body.burstX, 3, 0.4, 0);
    const press = this.squash.value;
    const y = this.at.y + jump.y;
    b.pic(pics.cart!, { x: this.x, y, rot: jump.rot * 0.3 });
    for (const wx of [-190, -64, 64, 190]) b.pic(pics.wheel!, { x: this.x + wx, y: y - 4, rot: this.roll });
    // It leans more the higher it is.
    const lean = body.swing.value * 0.05 + 0.004 * Math.sin(time * 1.1);
    for (let i = 0; i < shown; i++) {
      const { x, row } = slotOf(i);
      const t = tumble(body.since, this.x + x * 60 - body.burstX, i * 1.7, 0.55 + row * 0.1, i % 5 === 0 ? 1 : 0);
      const up = row * PARCEL.h * s * (1 + press * 0.5 + 0.012 * (h.lungs - 0.5));
      const px = this.x + x * PARCEL.w * s + lean * row * row * PARCEL.h * s * 0.5;
      b.pic(pics[`parcel${kindOf(i)}`]!, { x: px, y: y - BED - up + t.y * 0.6, rot: t.rot + lean * row * 0.5 + 0.03 * (dice(i, 7) - 0.5), sx: s * (1 - press * 0.3), sy: s * (1 + press * 0.5 + 0.02 * (h.lungs - 0.5)) });
    }
  }
}

export const kindOf = (i: number): number => Math.floor(dice(i, 3) * PARCELS) % PARCELS;
