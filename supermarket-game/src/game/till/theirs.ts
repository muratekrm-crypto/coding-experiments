/** What goes from the hand of a customer to the counter, and back into their pockets. */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import type { Place } from '../../render/hands/types';
import { spotOf, type Desk } from './desk';
import type { Mover } from './mover';
import { inTheirs } from './places';

const [own, matrix] = [new Matrix4(), new Matrix4()];

/**
 * Under the fingers of their right hand that pays, or on it if it is `open` for what they get; or where that would be if
 * nobody can be seen. `place`: one after the other, if there are several.
 */
export function inTheirHand({ view: { people } }: Ctx, { spec: { hands: { x, y, z } }, lay }: Desk, customer: number, place: number, into: Matrix4, isOpen = false): Matrix4 {
  return people?.socket(customer, 'grip_r', into) ? into.multiply(inTheirs(place, isOpen, own)) : lay(x, y, z, Math.PI, into);
}

/** Where things go over the counter from hand to hand. */
export const between = ({ spec: { hands: { x, y, z } }, lay }: Desk): Place => spotOf(lay(x, y, z, 0, matrix));

/** Seconds from an open hand, or from the counter, into theirs, and from there into a pocket. */
const CHANGES_HANDS = 0.12;
const POCKETS = 0.36;

export interface Leaving {
  /**
   * It is for the customer. What it is doing goes on for so many seconds; then `letGo` opens the hand it lies in, it goes
   * over into theirs, and a moment later it is in a pocket and gone.
   */
  add(mover: Mover, customer: number, after: number, gone: () => void, letGo?: () => void): void;
  frame(dt: number): void;
  /** Everything is gone at once. */
  clear(): void;
}

/** Takes care of what customers put away. */
export function createLeaving(ctx: Ctx, desk: Desk): Leaving {
  const all: { mover: Mover; customer: number; place: number; stays: number; left: number; gone: () => void; letGo: (() => void) | undefined }[] = [];
  return {
    add(mover, customer, after, gone, letGo) {
      const place = all.filter((other) => other.customer === customer).length;
      all.push({ mover, customer, place, stays: Math.max(1e-6, after), left: after + CHANGES_HANDS + POCKETS, gone, letGo });
    },
    frame(dt) {
      for (let i = all.length - 1; i >= 0; i--) {
        const one = all[i] as (typeof all)[number];
        one.left -= dt;
        if (one.stays > 0 && (one.stays -= dt) <= 0) {
          one.letGo?.();
          one.mover.go({ to: (into) => void inTheirHand(ctx, desk, one.customer, one.place, into, true), seconds: CHANGES_HANDS, high: 0.012 });
        }
        if (one.stays > 0 || one.mover.isMoving) one.mover.frame(dt);
        else one.mover.put(inTheirHand(ctx, desk, one.customer, one.place, matrix, true));
        if (one.left > 0) continue;
        all.splice(i, 1);
        one.gone();
      }
    },
    clear() {
      for (const { gone, letGo } of all.splice(0)) {
        letGo?.();
        gone();
      }
    },
  };
}
