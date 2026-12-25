/**
 * One counter as one sees it: goods on the belt and in the bag, money, the front of the till. It follows the events of the
 * simulation, whoever serves; the hands of the player come along where it is the player who does it.
 */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import { products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { secondsTo } from '../../render/hands/timing';
import { intoPan } from '../../audio/map/till';
import type { Goods } from '../../render/goods/types';
import { changeDue, servedAt, totalOf, type Stage, type TillState, type Visit } from '../../sim/state/tills';
import type { RungUp } from '../../sim/systems/tills';
import type { EventOf, SimEvent } from '../../sim/types';
import { createBags, type Bag } from './bags';
import { createBelt, type Belt } from './belt';
import { createCardPay, type CardStep } from './card';
import { spotOf, type Desk } from './desk';
import { createDrawer, type Drawer } from './drawer';
import { createFarewell } from './farewell';
import { createFriend } from './friend';
import { keysOf, type KeyBox } from './keys';
import { createLooks } from './looks';
import { createMine } from './mine';
import { createCash } from './money';
import { DRAWER, DROPPED, FRIEND, quickAfter, SETTLES, WEIGHED, weighedAfter } from './pace';
import { addPiece, markPieces } from './piece';
import { createReceipt } from './receipt';
import { createReturns, type Returns } from './returns';
import { createScale, type Scale } from './scale';
import { between, createLeaving } from './theirs';
import { createWare, type NewWare, type Ware } from './ware';
import { createGlass, createWheels } from './wheels';

export type TillEvent = Extract<SimEvent, { till: number }>;

export interface Counter {
  readonly desk: Desk;
  /** Goods one can point at. */
  readonly belt: Belt;
  readonly drawer: Drawer;
  readonly returns: Returns;
  readonly scale: Scale;
  /** From the belt into the pan of the scale, all in one movement. */
  weigh(units: readonly number[]): void;
  /** And back, as far as nobody has bought it by now. */
  unweigh(): void;
  /** A finger presses one of the keys with a picture. `isIdle`: nothing comes of it, not even an event with a sound. */
  pressPicture(place: number, isIdle: boolean): void;
  /** The glass finds no bars on it: over it, and back to where it lay. */
  misread(unit: number): void;
  /** The keys one can click while a price is typed. */
  readonly keys: readonly KeyBox[];
  /** One of those, or any other key of the till by its point on the model. */
  pressKey(name: string): void;
  /** A price that is being typed stands on the wheels; null brings the sum back. */
  typed(cents: number | null): void;
  tell(event: TillEvent): void;
  tick(): void;
  frame(dt: number, alpha: number): void;
  /** Everything as it is in the state, without a movement. */
  reset(): void;
  remove(): void;
}

/** Where the basket with things that nobody wanted stands: on the floor behind the counter; and with nothing in it, below the shelf for the knees. */
const RETURNS = { x: 1.02, z: -0.7, turn: Math.PI / 2, under: { x: -0.02, y: 0.149, z: -0.24 }, before: { x: 0.05, z: -0.72 } };
/** How high goods go over the edge of the counter on their way into it. */
const OVER_EDGE = 0.16;
/** Seconds that each thing needs there if somebody has gone without it. */
const CLEARED = 0.9;
const STEPS: Partial<Record<Stage, CardStep>> = { purse: 'hand', card: 'tray', laid: 'laid', signing: 'printed', signed: 'signed' };

export function createCounter(ctx: Ctx, desk: Desk): Counter {
  const { solids } = ctx.view;
  const goods = ctx.view.goods as Goods;
  const matrix = new Matrix4();
  const till = (): TillState | undefined => ctx.sim.state.tills[desk.id];
  const makeWare = (what: NewWare): Ware => createWare(goods, what);

  const belt = createBelt(desk, makeWare, addPiece(solids, 'divider', matrix), (customer, product, into) => ctx.view.people?.handOver(customer, product, into) ?? false);
  const bags = createBags(solids, desk);
  const drawer = createDrawer(solids, desk);
  const wheels = createWheels(desk.solid);
  const glass = createGlass(desk.solid);
  const leaving = createLeaving(ctx, desk);
  const mine = createMine(ctx, desk.id);
  const cash = createCash(ctx, desk, drawer, leaving, mine);
  const card = createCardPay(ctx, desk, leaving, mine);
  const receipt = createReceipt(ctx, desk, leaving, mine);
  const friend = createFriend(ctx, desk, leaving, mine);
  const returns = createReturns(
    solids, () => goods,
    desk.lay(RETURNS.x, 0, RETURNS.z, RETURNS.turn, new Matrix4()),
    desk.lay(RETURNS.under.x, RETURNS.under.y, RETURNS.under.z, 0, new Matrix4()), desk.lay(RETURNS.before.x, 0.03, RETURNS.before.z, 0, new Matrix4()),
  );
  const scale = createScale(ctx, desk);
  const looks = createLooks(ctx, desk);
  const keys = keysOf(desk);
  /** Whoever points at the counter points at all that stands on it. */
  const takeOff = desk.solid.carry({
    moveTo: () => {}, show: () => {}, remove: () => {},
    highlight(isOn) {
      markPieces(desk.piece, isOn);
      ctx.view.furniture.radio?.highlight(isOn);
    },
  });
  const farewell = createFarewell({ ctx, desk, bags, cash, card, drawer, receipt, friend, looks, mine });
  /** Seconds since something was rung up here. */
  let since = Infinity;

  /** With something in the open left hand: change, or the receipt for whoever signs. */
  const isHolding = (visit: Visit | null): boolean => visit !== null && (visit.stage === 'cash' || visit.stage === 'signing' || visit.stage === 'signed');

  /** What a hand comes for waits until it is there, and arrives in the same time. */
  function fetched(seconds: number, quick = 1): { after: number; seconds: number } {
    const after = mine.hands ? secondsTo('scan', 'grips') * quick : 0;
    return { after, seconds: seconds - after };
  }

  function ring({ units, by, total, product, price, how }: RungUp): void {
    const quick = quickAfter(since);
    const seconds = secondsTo('scan', 'lands') * quick;
    since = 0;
    const wares = units.flatMap(({ unit }) => belt.take(unit) ?? []);
    const isWeighed = how === 'weigh';
    if (isWeighed) {
      // Whoever works by themselves does it all in one go; so does what came onto the belt a moment ago.
      const late = wares.filter((ware) => !scale.has(ware));
      if (late.length > 0) scale.lay(late, WEIGHED.lands);
      if (by !== 0) scale.press(scale.pictures.indexOf(product));
    } else if (how === 'scan') glass.note();
    for (const [i, ware] of wares.entries()) {
      const bag = bags.now;
      const packed = bag.add(ware, seconds + (isWeighed ? weighedAfter(by === 0) + i * WEIGHED.apart : 0));
      const goes = () => {
        const start = spotOf(ware.mover.arrives(matrix));
        // One hand has one of them. The others follow it.
        const isInHand = by === 0 && i === 0;
        ware.mover.go({ to: (into) => void bag.placeOf(packed, into), ...(isInHand ? fetched(seconds + SETTLES, quick) : { seconds: seconds + SETTLES }), high: 0.1 });
        if (isInHand) mine.play('scan', { target: start, over: desk.spot('scanner'), to: () => spotOf(bag.placeOf(packed, matrix)), product, thing: ware.mover, quick });
      };
      if (isWeighed) scale.send(ware, WEIGHED.leaves + i * WEIGHED.apart, goes);
      else goes();
    }
    wheels.show(total);
    receipt.line({ what: nameOf(product, units.length), cents: price });
  }

  function weigh(units: readonly number[]): void {
    const wares = units.flatMap((unit) => belt.wares.get(unit) ?? []);
    const [first] = wares;
    if (!first) return;
    const quick = quickAfter(since);
    since = 0;
    const start = spotOf(first.mover.arrives(matrix));
    const seconds = secondsTo('scan', 'lands') * quick;
    scale.lay(wares, seconds, fetched(seconds, quick).after);
    mine.play('scan', { target: start, to: spotOf(scale.placeOf(first)), product: first.product, thing: first.mover, quick });
    const piece = ctx.sim.state.shop.furniture[desk.id];
    for (const { sound, ...how } of piece ? intoPan(piece, first.product, wares.length, seconds) : []) ctx.audio?.play(sound, how, 'into the pan of the scale');
  }

  function setAside({ unit, by, total }: EventOf<'till.setAside'>): void {
    const ware = belt.take(unit) ?? bags.now.take(unit);
    if (!ware) return;
    scale.drop(ware);
    const start = spotOf(ware.mover.arrives(matrix));
    const place = returns.add(ware);
    const seconds = secondsTo('scan', 'lands') + DROPPED + SETTLES;
    ware.mover.go({ to: place, ...(by === 0 ? fetched(seconds) : { seconds }), clears: OVER_EDGE });
    place(matrix);
    if (by === 0) mine.play('scan', { target: start, over: desk.spot('scanner'), to: spotOf(matrix), product: ware.product, thing: ware.mover });
    wheels.show(total);
    receipt.line({ what: 'put aside', cents: 0 });
  }

  function askForMoney({ customer, total, way }: EventOf<'till.totalled'>): void {
    const visit = visitOf(customer);
    const seconds = visit ? (visit.busy - ctx.sim.state.tick) / 10 : 0;
    wheels.total();
    looks.look(customer, 'till', 0.4);
    receipt.finish(total);
    if (way === 'card') card.find(customer, seconds);
    else cash.find(customer, visit?.tendered ?? [], seconds);
  }

  function takeMoney({ customer, way, pieces, change }: EventOf<'till.tendered'>): void {
    const isMine = till()?.operator === 0;
    friend.lay(customer, FRIEND.leaves);
    if (way === 'card') {
      card.tender(customer);
      return;
    }
    cash.tender(customer, pieces);
    drawer.open(DRAWER);
    wheels.show(change);
    if (isMine) mine.hands?.offer(true);
    receipt.tear(isMine);
  }

  const visitOf = (customer: number): Visit | undefined => till()?.visits.find((visit) => visit.customer === customer);
  const visitNow = (): Visit | null => servedAt(till() as TillState);

  function leave({ customer, units, pieces }: EventOf<'till.abandoned'>): void {
    mine.hands?.offer(false);
    for (const [i, { unit, product }] of units.entries()) {
      const ware = unit === null ? null : (belt.take(unit) ?? bags.now.take(unit));
      if (ware) scale.drop(ware);
      const place = returns.add(ware ?? product);
      ware?.mover.go({ to: place, after: i * 0.05, seconds: CLEARED, clears: OVER_EDGE });
    }
    if (pieces.length > 0) cash.withdraw(customer);
    card.withdraw(customer);
    friend.withdraw(customer);
    cash.putBack();
    receipt.reset([], null, 'slot');
    drawer.shut(0.5);
    wheels.show(0);
  }

  function misread(unit: number): void {
    const ware = belt.wares.get(unit);
    if (!ware) return;
    const place = ware.mover.arrives(new Matrix4());
    const start = spotOf(place);
    const seconds = secondsTo('scan', 'lands');
    ware.mover.go({ to: (into) => void into.copy(place), seconds });
    mine.play('scan', { target: start, over: desk.spot('scanner'), to: start, product: ware.product, thing: ware.mover });
    ctx.audio?.play('scan_miss', { at: start }, 'the bars are torn');
  }

  return {
    desk, belt, drawer, returns, scale, keys, weigh, misread,
    unweigh() {
      for (const ware of scale.empty()) if (belt.wares.has(ware.id)) belt.fetch(ware);
    },
    pressPicture(place, isIdle) {
      const target = spotOf(scale.lampAt(place, matrix));
      scale.press(place);
      mine.play('press', { target });
      if (isIdle) ctx.audio?.play('switch_on', { at: target, db: -5, gap: 0 }, 'a key without a picture');
    },
    pressKey(name) {
      const one = keys.find(({ key }) => key === name);
      const target = one ? { x: one.x, y: one.y, z: one.z, heading: one.heading } : desk.spot(name);
      mine.play('press', { target, hand: 'left' });
      const isFigure = Number.isFinite(Number(name));
      ctx.audio?.play(isFigure ? 'ui_type' : 'switch_on', { bus: 'hands', at: target, db: isFigure ? 7 : -5, gap: 0 }, 'a key of the till');
    },
    typed(cents) {
      const visit = visitNow();
      wheels.show(cents ?? (visit ? totalOf(visit) : 0));
    },
    tell(event) {
      switch (event.type) {
        case 'till.left':
          if (event.by !== 0) return;
          mine.leave();
          cash.layAside();
          receipt.layAside();
          return;
        case 'till.entered':
          if (event.by !== 0 || !isHolding(visitNow())) return;
          mine.hands?.offer(true);
          cash.takeUp();
          receipt.takeUp();
          return;
        case 'till.laid':
          belt.lay(event);
          return;
        case 'till.divided':
        case 'till.undivided':
          belt.divide(event.type === 'till.divided');
          return;
        case 'till.rung':
          ring(event);
          return;
        case 'till.declined': {
          const ware = belt.wares.get(event.unit);
          if (ware) ware.isUnwanted = true;
          looks.look(event.customer, 'you', 0.8, 0.9);
          return;
        }
        case 'till.asked': {
          const ware = belt.wares.get(event.unit);
          if (ware && event.by === 0) mine.play('point', { target: spotOf(ware.mover.arrives(matrix)) });
          looks.look(event.customer, 'you', 1.4, 0.25);
          return;
        }
        case 'till.setAside':
          setAside(event);
          return;
        case 'till.totalled':
          askForMoney(event);
          return;
        case 'till.tendered':
          takeMoney(event);
          return;
        case 'till.given':
          cash.give(event.piece, event.by === 0);
          return;
        case 'till.takenBack':
          cash.takeBack(event.piece, event.by === 0);
          return;
        case 'till.cardLaid':
          card.lay(event.by === 0);
          return;
        case 'till.leverPulled':
          card.pull(event.by === 0);
          card.sign(event.customer, nameFor(ctx, event.customer), ((visitOf(event.customer)?.busy ?? 0) - ctx.sim.state.tick) / 10);
          if (event.by === 0) mine.hands?.offer(true);
          receipt.tear(event.by === 0);
          return;
        case 'till.signed':
          card.signed();
          return;
        case 'till.slipTorn':
          card.tear(event.customer, event.by === 0);
          return;
        case 'till.waited':
          // First the clock, and then whoever stands under it.
          looks.look(event.customer, 'clock', 1.3, 0.15);
          looks.look(event.customer, 'you', 0.9, 1.45);
          return;
        case 'till.mistaken':
          if (event.mistake === 'short' && event.by === 0) mine.play('give', { to: between(desk) });
          if (event.mistake === 'wrong_key' && event.by !== 0 && event.as) scale.press(scale.pictures.indexOf(event.as));
          if (event.mistake !== 'over_kept') looks.look(event.customer, 'you', 1.1);
          return;
        case 'till.paid':
          farewell.begin(event);
          return;
        case 'till.leftBehind':
          for (const product of event.products) returns.add(product);
          return;
        case 'till.tipped':
          farewell.tip(event);
          return;
        case 'till.bagTaken':
          farewell.bagIsTaken(event.customer);
          return;
        case 'till.abandoned':
          leave(event);
          return;
        // The player has it on their arm: module.ts.
        case 'till.collected':
          if (event.by !== 0) returns.empty();
          return;
        case 'till.deposited':
          if (event.by !== 0) returns.put((till()?.returns ?? []).map(({ product }) => product));
          return;
        default:
      }
    },
    tick() {
      const now = till();
      if (now) belt.tick(now);
    },
    frame(dt, alpha) {
      since += dt;
      const isServed = (till()?.operator ?? null) !== null;
      belt.frame(dt, alpha);
      drawer.frame(dt);
      farewell.frame(dt);
      bags.frame(dt);
      returns.frame(dt);
      wheels.frame(dt);
      glass.frame(dt, isServed);
      scale.frame(dt);
      cash.frame(dt);
      card.frame(dt);
      receipt.frame(dt);
      friend.frame(dt);
      leaving.frame(dt);
      looks.frame(dt, till());
    },
    reset() {
      const now = till();
      if (!now) return;
      since = Infinity;
      leaving.clear();
      looks.forget();
      farewell.reset();
      scale.reset();
      belt.reset(now);
      bags.reset();
      const visit = servedAt(now);
      fill(bags.now, visit);
      returns.put(now.returns.map(({ product }) => product));
      const isCash = visit?.stage === 'cash';
      const isMine = now.operator === 0;
      cash.reset(isCash ? visit.tendered : [], isCash ? visit.given : [], isMine);
      if (visit?.stage === 'purse' && visit.payer.way !== 'card') cash.find(visit.customer, visit.tendered, (visit.busy - ctx.sim.state.tick) / 10);
      card.reset(visit?.payer.way === 'card' ? (STEPS[visit.stage] ?? 'none') : 'none', visit?.customer ?? 0, visit ? nameFor(ctx, visit.customer) : '');
      friend.reset(visit && visit.stage !== 'goods' && visit.stage !== 'purse' ? visit.customer : null);
      drawer.put(isCash ? 1 : 0);
      wheels.put(visit ? (isCash ? changeDue(visit) : totalOf(visit)) : 0);
      const isAsked = visit !== null && visit.stage !== 'goods';
      receipt.reset((visit?.rung ?? []).map(({ unit: { product }, price }) => ({ what: nameOf(product, 1), cents: price })), isAsked ? totalOf(visit) : null, isHolding(visit) ? (isMine ? 'palm' : 'counter') : 'slot');
      if (isMine) mine.hands?.offer(isHolding(visit));
    },
    remove() {
      takeOff();
      looks.forget();
      leaving.clear();
      farewell.remove();
      scale.remove();
      belt.remove();
      bags.remove();
      returns.remove();
      cash.reset([], [], false);
      card.remove();
      receipt.remove();
      friend.remove();
      drawer.remove();
    },
  };

  /** What was rung up before a load. */
  function fill(bag: Bag, visit: Visit | null): void {
    for (const { id, unit: { product } } of visit?.rung ?? []) {
      const ware = makeWare({ id, product, customer: visit?.customer ?? 0 });
      const packed = bag.add(ware);
      ware.mover.go({ to: (into) => void bag.placeOf(packed, into), seconds: 0 });
    }
    bag.frame(0);
  }
}

/** As a receipt has it. */
function nameOf(product: ProductId, count: number): string {
  const { name } = products.get(product);
  return count > 1 ? `${count} ${name}` : name;
}

/** What somebody writes who is nobody we know. */
function nameFor({ sim: { state } }: Ctx, customer: number): string {
  const look = state.bodies[customer]?.look ?? '';
  return look ? `${'ABCDEFGHJKLMNPRSTVW'[customer % 19]}. ${look.charAt(0).toUpperCase()}${look.slice(1)}` : 'A. Customer';
}
