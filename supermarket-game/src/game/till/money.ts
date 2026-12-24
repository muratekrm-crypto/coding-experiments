/**
 * Money at the counter, piece by piece: in the hand of the customer, on the tray, in the open palm of whoever serves, and on
 * its way between them and the drawer. What is where says the simulation; here it only gets there.
 */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import { MOMENTS } from '../../render/hands/timing';
import type { Solid } from '../../render/solids/solids';
import { isNote, type Piece as Money } from '../../shared/coins';
import { spotOf, type Desk } from './desk';
import { shapeOfMoney, type Drawer } from './drawer';
import { createMover, type Mover } from './mover';
import { FALLS, GIVEN, laidAfter, pouredAfter, TIP } from './pace';
import type { Mine } from './mine';
import { addPiece } from './piece';
import { ASIDE, inPalm, inTips, onTray } from './places';
import { inTheirHand, type Leaving } from './theirs';

interface Coin {
  readonly piece: Money;
  readonly solid: Solid;
  readonly mover: Mover;
  /** Goes with the hand of the customer for so many seconds more, and may be let go of after others. */
  held: number;
  fall: ((after: number) => void) | null;
  /** Its place in the palm. */
  slot: number;
  /** Takes it out of the palm. */
  letGo: (() => void) | null;
}

export interface Cash {
  /** The customer has found these pieces: in so many seconds they will lie on the tray. */
  find(customer: number, pieces: readonly Money[], seconds: number): void;
  /** They are laid on the tray, one after the other. */
  tender(customer: number, pieces: readonly Money[]): void;
  /** One from the drawer into the palm, and back. */
  give(piece: Money, isMine: boolean): void;
  takeBack(piece: Money, isMine: boolean): void;
  /** All of it goes back into the drawer. */
  putBack(): void;
  /** What is in the palm lies on the counter while the player is away, and comes back into it. */
  layAside(): void;
  takeUp(): void;
  /** What is in the palm changes hands. */
  handOver(customer: number): void;
  /** From the hand of the customer back to the tray: what was too much. */
  bringBack(customer: number, pieces: readonly Money[], after: number): void;
  /** From the hand of the customer beside the tray: for whoever serves. */
  tip(customer: number, pieces: readonly Money[]): void;
  /** Straight from the drawer to them, `after` so many seconds. */
  pass(customer: number, pieces: readonly Money[], after: number): void;
  /** All that lies on the tray, as one thing that a hand can take. It is gone where it is taken to. */
  gather(): Mover | null;
  /** The customer takes it off the tray again. */
  withdraw(customer: number): void;
  readonly onTray: number;
  readonly inPalm: number;
  /** `isHeld`: what was given is in the palm of the player. */
  reset(tendered: readonly Money[], given: readonly Money[], isHeld: boolean): void;
  frame(dt: number): void;
}

/** The money is in the hand that pays so long before it lies on the tray: before that both hands are at the purse. */
const FOUND = 0.4;
/** Seconds between two coins that somebody lets go of all together. */
const POURS = 0.006;
/** No more tips than this are kept in sight. */
const TIPS = 12;
/** What the hand has let go of lies there so much later. */
const LIES = 0.05;
/** Seconds until a hand is at the money on the tray or in the drawer and takes it from there. */
const TAKES = 0.17;

/** From the drawer into the palm, and back. It waits for the hand that comes for it; without one it sets off at once. */
function wayOf(piece: Money, isMine: boolean): { after: number; seconds: number } {
  const { grips, lands } = MOMENTS[isNote(piece) ? 'note' : 'coin'];
  return isMine ? { after: grips / 1000, seconds: (lands - grips) / 1000 + LIES } : { after: 0, seconds: lands / 1000 };
}

const [matrix, own] = [new Matrix4(), new Matrix4()];

export function createCash(ctx: Ctx, desk: Desk, drawer: Drawer, leaving: Leaving, mine: Mine): Cash {
  const { solids } = ctx.view;
  const tray: Coin[] = [];
  const palm: Coin[] = [];
  const tips: Coin[] = [];
  /** Back among the others in the drawer. */
  const back = new Set<Coin>();
  const groups: { mover: Mover; coins: Coin[] }[] = [];
  const due: { left: number; run(): void }[] = [];
  const dish = desk.socket('tray', new Matrix4());
  const before = desk.lay(ASIDE.money.x, ASIDE.money.y, ASIDE.money.z, Math.PI, new Matrix4());

  function make(piece: Money, start: Matrix4): Coin {
    const solid = addPiece(solids, shapeOfMoney(piece), start);
    const mover = createMover((place) => solid.moveTo(place));
    mover.put(start);
    return { piece, solid, mover, held: 0, fall: null, slot: 0, letGo: null };
  }

  function drop(coin: Coin): void {
    coin.letGo?.();
    coin.solid.remove();
  }

  const theirs = (customer: number, place: number, into: Matrix4, isOpen = false) => inTheirHand(ctx, desk, customer, place, into, isOpen);

  function freeSlot(isPaper: boolean): number {
    const taken = new Set(palm.filter(({ piece }) => isNote(piece) === isPaper).map(({ slot }) => slot));
    let slot = 0;
    while (taken.has(slot)) slot++;
    return slot;
  }

  function intoPalm(piece: Money, start: Matrix4): Coin {
    const coin = make(piece, start);
    coin.slot = freeSlot(isNote(piece));
    palm.push(coin);
    if (isNote(piece)) stack();
    return coin;
  }

  /** Where it lies in the palm: on its place, and as high as the notes under it want it. */
  const lies = ({ piece, slot }: Coin, into: Matrix4) => inPalm(piece, slot, palm.filter((one) => isNote(one.piece)).length, into);

  /** There is one note more, or one less, under the coins. */
  function stack(): void {
    for (const coin of palm) if (coin.letGo && !isNote(coin.piece)) hold(coin);
  }

  function hold(coin: Coin): void {
    const { hands } = mine;
    if (!hands) return;
    release(coin);
    coin.letGo = hands.keep(coin.mover, 'left', 'palm', lies(coin, matrix));
  }

  function release(coin: Coin): void {
    coin.letGo?.();
    coin.letGo = null;
  }

  /** Into the open hand of the player, or without one to the others on the counter. */
  function goIn(coin: Coin, seconds: number, after = 0): void {
    coin.mover.go({
      to(into) {
        const { hands } = mine;
        if (hands) hands.placeOf('left', 'palm', into).multiply(lies(coin, own));
        else onTray(palm.map(({ piece }) => piece), palm.indexOf(coin), into).premultiply(before);
      },
      seconds, after, high: 0.03, lands: () => hold(coin),
    });
  }

  let payer = 0;
  function find(customer: number, pieces: readonly Money[], seconds: number): void {
    tray.splice(0).forEach(drop);
    payer = customer;
    for (const [i, piece] of pieces.entries()) {
      const coin = make(piece, theirs(customer, i, matrix));
      coin.held = Infinity;
      coin.solid.show(seconds <= FOUND);
      tray.push(coin);
    }
    if (seconds > FOUND) due.push({ left: seconds - FOUND, run: () => tray.forEach(({ solid }) => solid.show(true)) });
  }

  /** Each one stays with the hand of the customer until its turn comes. */
  function layDown(coins: readonly Coin[], after: number, to: (coin: Coin, into: Matrix4) => void, { seconds, high } = { seconds: FALLS, high: 0.015 }): void {
    for (const [i, coin] of coins.entries()) {
      coin.solid.show(true);
      coin.fall = (left) => {
        coin.held = left;
        coin.mover.go({ to: (into) => to(coin, into), after: left, seconds, high });
      };
      coin.fall(after + laidAfter(i, coins.length));
    }
  }

  /** Whoever is asked to take the change while still counting lets go of all of them at once. */
  function pourRest(customer: number): void {
    const rest = tray.filter(({ held }) => held > 0);
    for (const [i, coin] of rest.entries()) coin.fall?.(Math.min(coin.held, i * POURS));
    if (rest.length > 0) ctx.view.people?.countsOut(customer, rest.length, POURS);
  }

  function ontoTray(customer: number, coins: readonly Coin[], after: number): void {
    const pieces = tray.map(({ piece }) => piece);
    due.push({ left: after, run: () => ctx.view.people?.countsOut(customer, coins.length, laidAfter(1, coins.length)) });
    layDown(coins, after, (coin, into) => void onTray(pieces, tray.indexOf(coin), into).premultiply(dish));
  }

  /** `isOpen`: they lie on the palm, and not under the fingers. */
  function follow(coins: readonly Coin[], customer: number, dt: number, isOpen = false): void {
    for (const [i, coin] of coins.entries()) {
      if (coin.held > 0) {
        coin.held -= dt;
        coin.mover.moveTo(theirs(customer, i, matrix, isOpen));
      }
      coin.mover.frame(dt);
    }
  }

  /** Out of the palm, back among the others. */
  function goBack(coin: Coin, isMine = false): void {
    const { after, seconds } = wayOf(coin.piece, isMine);
    back.add(coin);
    coin.mover.go({ to: (into) => void drawer.socket(coin.piece, into), after, seconds, high: 0.03, lands: () => (back.delete(coin), drop(coin)) });
    // It lies in the palm until the other hand has it.
    if (after > 0) due.push({ left: after, run: () => release(coin) });
    else release(coin);
  }

  return {
    find,
    tender(customer, pieces) {
      if (tray.length !== pieces.length) find(customer, pieces, 0);
      ontoTray(customer, tray, 0);
    },
    give(piece, isMine) {
      const coin = intoPalm(piece, drawer.socket(piece, matrix));
      const { after, seconds } = wayOf(piece, isMine);
      goIn(coin, seconds, after);
      if (isMine) mine.play(isNote(piece) ? 'note' : 'coin', { target: () => spotOf(drawer.socket(piece, matrix)), thing: coin.mover });
    },
    takeBack(piece, isMine) {
      const place = palm.findLastIndex((coin) => coin.piece === piece);
      const [coin] = place < 0 ? [] : palm.splice(place, 1);
      if (!coin) return;
      if (isNote(piece)) stack();
      goBack(coin, isMine);
      if (isMine) mine.play(isNote(piece) ? 'note' : 'coin', { target: () => spotOf(coin.mover.place), to: () => spotOf(drawer.socket(piece, matrix)), thing: coin.mover });
    },
    putBack: () => palm.splice(0).forEach((coin) => goBack(coin)),
    layAside() {
      for (const coin of palm) {
        release(coin);
        goIn(coin, 0.25);
      }
    },
    takeUp: () => palm.forEach((coin, i) => goIn(coin, 0.2, 0.12 + i * 0.02)),
    handOver(customer) {
      pourRest(customer);
      const all = palm.splice(0);
      for (const [i, coin] of all.entries()) {
        // In the palm, or still on its way there, until the hand is with the customer.
        leaving.add(coin.mover, customer, GIVEN + pouredAfter(i, all.length), () => coin.solid.remove(), () => release(coin));
      }
    },
    bringBack(customer, pieces, after) {
      payer = customer;
      const coins = pieces.map((piece, i) => make(piece, theirs(customer, i, matrix)));
      tray.push(...coins);
      ontoTray(customer, coins, after);
      hideUntil(coins, after);
    },
    tip(customer, pieces) {
      const coins = pieces.map((piece, i) => make(piece, theirs(customer, i, matrix, true)));
      const first = tips.length;
      tips.push(...coins);
      layDown(coins, TIP.leaves, (coin, into) => void desk.lay(0, 0, 0, 0, into).multiply(inTips(first + coins.indexOf(coin), own)), { seconds: TIP.falls, high: 0.07 });
      hideUntil(coins, TIP.leaves);
      while (tips.length > TIPS) drop(tips.shift() as Coin);
    },
    pass(customer, pieces, after) {
      for (const [i, piece] of pieces.entries()) {
        const coin = make(piece, drawer.socket(piece, matrix));
        coin.solid.show(false);
        due.push({ left: after + pouredAfter(i, pieces.length), run() {
          coin.solid.show(true);
          leaving.add(coin.mover, customer, TAKES, () => coin.solid.remove());
        } });
      }
    },
    gather() {
      if (tray.length === 0) return null;
      const coins = tray.splice(0);
      const inverse = dish.clone().invert();
      const rests = coins.map(({ mover }) => mover.place.clone().premultiply(inverse));
      // The hand may still have hold of it when it has long been poured into the drawer.
      const mover = createMover((place) => coins.forEach((coin, i) => coin.mover.put(own.multiplyMatrices(place, rests[i] as Matrix4))));
      mover.put(dish);
      groups.push({ mover, coins });
      return mover;
    },
    withdraw(customer) {
      for (const [i, coin] of tray.splice(0).entries()) leaving.add(coin.mover, customer, TAKES + i * 0.03, () => coin.solid.remove());
    },
    get onTray() { return tray.length; },
    get inPalm() { return palm.length; },
    reset(tendered, given, isHeld) {
      for (const list of [tray, palm, tips]) list.splice(0).forEach(drop);
      back.forEach(drop);
      back.clear();
      for (const { coins } of groups.splice(0)) coins.forEach(drop);
      due.length = 0;
      for (const [i, piece] of tendered.entries()) tray.push(make(piece, onTray(tendered, i, matrix).premultiply(dish)));
      for (const [i, piece] of given.entries()) {
        const coin = intoPalm(piece, onTray(given, i, matrix).premultiply(before));
        if (isHeld) hold(coin);
      }
    },
    frame(dt) {
      for (let i = due.length - 1; i >= 0; i--) {
        const one = due[i] as (typeof due)[number];
        if ((one.left -= dt) > 0) continue;
        due.splice(i, 1);
        one.run();
      }
      follow(tray, payer, dt);
      follow(tips, payer, dt, true);
      for (const { mover } of palm) mover.frame(dt);
      for (const { mover } of back) mover.frame(dt);
      for (let i = groups.length - 1; i >= 0; i--) {
        const { mover, coins } = groups[i] as (typeof groups)[number];
        mover.frame(dt);
        if (mover.isMoving) continue;
        groups.splice(i, 1);
        coins.splice(0).forEach(drop);
      }
    },
  };

  /** Until then it is in a pocket still. */
  function hideUntil(coins: readonly Coin[], after: number): void {
    for (const { solid } of coins) solid.show(false);
    due.push({ left: Math.max(0, after - 0.25), run: () => coins.forEach(({ solid }) => solid.show(true)) });
  }
}
