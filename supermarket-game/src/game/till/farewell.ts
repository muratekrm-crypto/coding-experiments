/** What happens once it is paid: change, receipt and slip change hands, the stamp comes down, the bag goes over, and the money into the drawer. */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import type { Goods } from '../../render/goods/types';
import { secondsTo, type Action } from '../../render/hands/timing';
import type { Order } from '../../render/hands/types';
import type { EventOf } from '../../sim/types';
import type { Bag, Bags } from './bags';
import type { CardPay } from './card';
import { spotOf, type Desk } from './desk';
import type { Drawer } from './drawer';
import type { Friend } from './friend';
import type { Looks } from './looks';
import type { Mine } from './mine';
import type { Cash } from './money';
import { GIVEN, goodbyeOf } from './pace';
import type { Receipt } from './receipt';
import { sunFor } from './sun';
import { between } from './theirs';

export interface Farewell {
  begin(event: EventOf<'till.paid'>): void;
  tip(event: EventOf<'till.tipped'>): void;
  /** From now on the bag is drawn with the customer. */
  bagIsTaken(customer: number): void;
  reset(): void;
  frame(dt: number): void;
  remove(): void;
}

export interface Parts {
  ctx: Ctx;
  desk: Desk;
  bags: Bags;
  cash: Cash;
  card: CardPay;
  drawer: Drawer;
  receipt: Receipt;
  friend: Friend;
  looks: Looks;
  mine: Mine;
}

/** Metres between a bag and the counter it is lifted over. */
const CLEARS = 0.025;
/** Where it is held out, handles first, in metres of the counter: before the tray, towards them. For anything further away they bow so deep that their arm hides their face. */
const HELD = { x: 0.17, y: 0.935, z: 0.43 };
/** Whoever is not taller than this would have an arm before the face up there: they get it over the edge of the counter, and take it below the chin. */
const SMALL = 1.64;
/** Metres of the counter, and how far its foot is below the top of their head. */
const HANDED_DOWN = { x: 0.27, z: 0.61, below: 0.8 };

export function createFarewell({ ctx, desk, bags, cash, drawer, receipt, friend, looks, mine }: Parts): Farewell {
  const matrix = new Matrix4();
  /** Bags that are paid for, until their owner has them. */
  const handed = new Map<number, Bag>();
  const due: { left: number; run(): void }[] = [];
  const later = (left: number, run: () => void) => void due.push({ left, run });

  /** The next thing for the left hand. The right one may be with the next customer already. */
  function chore(isMine: boolean, begins: number, action: Action, order: () => Order): void {
    if (isMine) later(begins, () => mine.play(action, { hand: 'left', ...order() }));
  }

  function send(bag: Bag, customer: number, lands: number, isMine: boolean): void {
    const height = ctx.sim.state.bodies[customer]?.height ?? Infinity;
    const { x, y, z } = height > SMALL ? HELD : { ...HANDED_DOWN, y: height - HANDED_DOWN.below };
    const place = desk.lay(x, y, z, 0, new Matrix4());
    const over = desk.lay(HELD.x, HELD.y, HELD.z, 0, new Matrix4());
    // Over the counter, however far down it goes behind it.
    const clears = HELD.y + CLEARS - Math.max(bag.mover.place.elements[13] as number, y);
    const [grips, seconds] = [secondsTo('carry', 'grips'), secondsTo('carry', 'lands')];
    handed.set(customer, bag);
    const begins = Math.max(0, lands - seconds);
    later(begins, () => {
      bag.open(false);
      bag.mover.go({ to: (into) => void into.copy(place), after: grips, seconds: seconds - grips, clears });
    });
    chore(isMine, begins, 'carry', () => ({ target: () => spotOf(bag.cords(matrix)), to: () => spotOf(bag.cordsAt(place, matrix)), over: () => spotOf(bag.cordsAt(over, matrix)), thing: bag.hung }));
    ctx.view.people?.bringBag(customer, spotOf(place));
  }

  return {
    begin(event) {
      const { customer, by, way, change, returned, instead } = event;
      const isMine = by === 0;
      const { goods } = ctx.view;
      const { tills, shoppers } = ctx.sim.state;
      const visit = tills[desk.id]?.visits.find((one) => one.customer === customer);
      const sun = visit && sunFor(event, visit, shoppers[customer]);
      const times = goodbyeOf({ way, isPleased: sun?.isEarned ?? false, returned: returned.length, instead: instead.length });
      const bag = bags.now;

      if (isMine) {
        mine.play('give', { to: between(desk) });
        mine.hands?.offer(false);
      }
      cash.handOver(customer);
      if (!isMine && change.length > 0) cash.pass(customer, change, GIVEN);
      receipt.handOver(customer, GIVEN);

      if (times.stamp !== null && times.card !== null) {
        friend.stamp(times.stamp, isMine, sun?.why ?? '');
        friend.send(times.card, (into) => void bag.top(into));
        looks.look(customer, 'stamp', 0.45, Math.max(0, times.stamp - 0.2));
      } else friend.withdraw(customer, isMine ? sun?.why : undefined);

      bag.sell((product) => (goods as Goods).unit(product, 'other', true));
      bags.change(times.bagAgain);
      send(bag, customer, times.bag, isMine);
      looks.look(customer, 'you', 1, times.bag + 0.1);

      if (returned.length > 0) cash.bringBack(customer, returned, times.returned);
      if (instead.length > 0) {
        cash.pass(customer, instead, times.instead);
        chore(isMine, times.instead - GIVEN, 'give', () => ({ to: between(desk) }));
      }
      if (times.sweep === null || times.shut === null) return;
      const [gathers, takes] = [secondsTo('gather', 'lands'), secondsTo('gather', 'grips')];
      later(times.sweep - gathers, () => {
        const all = cash.gather();
        if (!all) return;
        all.go({ to: (into) => void drawer.socket(1000, into), after: takes, seconds: gathers - takes, high: 0.06 });
        if (isMine) mine.play('gather', { hand: 'left', target: desk.spot('tray'), to: () => spotOf(drawer.socket(1000, matrix)), thing: all });
      });
      drawer.shut(times.shut);
      chore(isMine, times.shut - secondsTo('shut', 'lands'), 'shut', () => ({ target: () => desk.spot('drawer') }));
    },
    tip: ({ customer, pieces }) => cash.tip(customer, pieces),
    bagIsTaken(customer) {
      if (!handed.has(customer)) return;
      handed.get(customer)?.remove();
      handed.delete(customer);
      friend.gone();
    },
    reset() {
      due.length = 0;
      for (const bag of handed.values()) bag.remove();
      handed.clear();
    },
    frame(dt) {
      for (let i = due.length - 1; i >= 0; i--) {
        const one = due[i] as (typeof due)[number];
        if ((one.left -= dt) > 0) continue;
        due.splice(i, 1);
        one.run();
      }
      for (const bag of handed.values()) bag.frame(dt);
    },
    remove() {
      due.length = 0;
      for (const bag of handed.values()) bag.remove();
      handed.clear();
    },
  };
}
