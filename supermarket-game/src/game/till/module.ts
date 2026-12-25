/** The checkout: everything at the counter that one sees and does. Rules are in src/sim/till, sounds in src/audio/map/till.ts. */
import type { Ctx, Module } from '../../app';
import { products } from '../../data/index';
import { tillRules } from '../../data/tills';
import type { ProductId } from '../../data/types';
import { headingOfTurn } from '../../shared/heading';
import type { Piece } from '../../sim/state/shop';
import { standAt } from '../../sim/state/tills';
import type { Target } from '../interact/things';
import { partly } from '../player';
import { createArmful, type Armful } from './armful';
import { createCounter, type Counter } from './counter';
import { deskOf } from './desk';
import { createLines, type Lines } from './lines';
import { createPractice, type Practice } from './practice';
import { createSeat, type Seat } from './seat';
import { createServing, hasInHand, type Serving } from './serving';
import { createDeals, createFigures, createMoney, createPictures, createWares } from './things';
import { addTillVerbs, wayTo } from './verbs';

declare module '../../test/api' {
  interface TestApi {
    /** From now on these have to be weighed. For as long as nothing in the shop is loose. */
    sellLoose(products: readonly ProductId[]): void;
  }
}

const pieceOf = ({ sim }: Ctx, id: number): Piece | null => sim.state.shop.furniture[id] ?? null;

/** Seconds: whoever walks for longer than a step means to go. */
const GOES = 0.4;
/** Seconds for the way up to the counter that is still missing, and until that is given up. */
const COMES = { within: 0.2, most: 0.6 };
const WAYS = ['walk_ahead', 'walk_back', 'walk_left', 'walk_right'] as const;

export function createCheckout(): Module {
  const counters = new Map<number, Counter>();
  /** Counters have come, gone or been moved. */
  let isNew = true;
  let isAtWork = false;
  /** Seconds for which the player has been walking behind a counter without a pause; null while they still walk as they came. */
  let walked: number | null = null;
  /** On the way to step in there. */
  let coming: { till: number; left: number } | null = null;
  let serving: Serving;
  let practice: Practice;
  let lines: Lines;
  let seat: Seat;
  let arm: Armful;

  /** Whoever serves does not switch off the radio because it stands behind the tray. The customer is meant only while there is something to hand over. */
  const isWork = (target: Target): boolean => target.kind === 'ware' || target.kind === 'picture' || target.kind === 'figure' || target.kind === 'money' || target.kind === 'deal' || (target.kind === 'person' && serving.visit?.customer === target.body && serving.visit.stage === 'cash' && hasInHand(serving.visit));

  /** As the rules see it: they hear of a step once per tick. */
  const isThere = ({ sim: { state } }: Ctx, piece: Piece) => wayTo(piece, state.player).metres <= tillRules.reach.stepsIn;

  /** In as soon as one is near enough. */
  function step(ctx: Ctx, dt: number): void {
    if (!coming) return;
    const { till } = coming;
    const piece = pieceOf(ctx, till);
    if ((coming.left -= dt) < 0 || !piece) coming = null;
    else if (isThere(ctx, piece)) {
      coming = null;
      ctx.player.act({ type: 'till.enter', till });
    }
  }

  function clear(): void {
    for (const counter of counters.values()) counter.remove();
    counters.clear();
    isNew = true;
  }

  /** One for every till there is. */
  function setUp(ctx: Ctx): void {
    isNew = false;
    for (const id of Object.keys(ctx.sim.state.tills).map(Number)) {
      const desk = deskOf(ctx, id);
      if (!desk) continue;
      const counter = createCounter(ctx, desk);
      counters.set(id, counter);
      counter.reset();
    }
  }

  /** The one who is served, and whoever still says goodbye. Not the next one: the head must not move while one takes aim at a coin. */
  function meet({ sim: { state } }: Ctx): void {
    const { till, visit } = serving;
    seat.face(till?.visits.flatMap((one) => (one === visit || one.stage === 'goodbye' ? (state.bodies[one.customer]?.eye ?? []) : [])) ?? []);
  }

  return {
    id: 'checkout',
    init(ctx) {
      practice = createPractice(ctx.settings, () => lines.changed());
      serving = createServing(ctx, counters, {
        changed() {
          lines.changed();
          practice.goesOn();
        },
        swept: () => practice.does('till.sweep'),
        turnTo: (work) => seat.turnTo(work),
      });
      lines = createLines(serving, practice, ctx.player.codeOf);
      seat = createSeat(ctx);
      arm = createArmful(ctx);
      const { things, verbs } = ctx.player;
      things.add(createWares(serving));
      things.add(createPictures(serving));
      things.add(createFigures(serving));
      things.add(createMoney(serving));
      things.add(createDeals(ctx, serving, counters));
      addTillVerbs(verbs, {
        serving, practice,
        come(till) {
          const piece = pieceOf(ctx, till);
          if (piece && !isThere(ctx, piece)) ctx.player.glideTo(standAt(piece, 'operator'), COMES.within);
          coming = { till, left: COMES.most };
          step(ctx, 0);
        },
      });
      if (!ctx.test) return;
      ctx.test.sellLoose = (ids) => {
        for (const id of ids) products.get(id).loose = true;
        clear();
      };
    },
    reset() {
      coming = null;
      clear();
      arm.reset();
      serving.forget();
      lines.forget();
    },
    event(ctx, event) {
      if (event.type === 'furniture.bought' || event.type === 'furniture.moved' || event.type === 'furniture.sold') clear();
      lines.tell(event);
      if (event.type === 'slot.returned' && event.by === 0 && event.from === 'basket') arm.take(event.product);
      if (!('till' in event)) return;
      const counter = counters.get(event.till);
      counter?.tell(event);
      meet(ctx);
      if (event.till === serving.till?.id) practice.goesOn();
      if (!('by' in event) || event.by !== 0) {
        if (event.type === 'till.tendered' && serving.till?.id === event.till && event.change > 0) seat.turnTo('money');
        return;
      }
      if (event.type === 'till.entered') seat.sit(pieceOf(ctx, event.till) as Piece);
      else if (event.type === 'till.left') {
        serving.forget();
        practice.does('till.leave');
      }
      else if (event.type === 'till.collected') arm.receive(counter?.returns.release() ?? null);
      else if (event.type === 'till.deposited') {
        const basket = arm.release();
        if (basket) counter?.returns.receive(basket);
      }
      else if (event.type === 'till.rung') practice.does(`till.${event.how}`);
      else if (event.type === 'till.given') practice.does('till.give');
      else if (event.type === 'till.takenBack') practice.does('till.take_back');
      else if (event.type === 'till.paid') {
        practice.does(event.way === 'card' ? 'till.card' : 'till.hand_over');
        // Whoever has served three customers without sweeping does not want to.
        practice.does('till.sweep');
        seat.turnTo('goods');
      }
    },
    tick() {
      for (const counter of counters.values()) counter.tick();
    },
    frame(ctx, dt, alpha) {
      if (isNew && partly(ctx).view?.goods) setUp(ctx);
      for (const counter of counters.values()) counter.frame(dt, alpha);
      arm.frame(dt);
      serving.frame(dt);
      if (serving.areHandsFull) partly(ctx).glasses?.lower();
      step(ctx, dt);
      const isBusy = serving.till !== null && serving.till.visits.length > 0;
      if (isBusy !== isAtWork) ctx.player.things.only(isBusy ? isWork : null);
      const counter = serving.till && pieceOf(ctx, serving.till.id);
      ctx.player.seat(counter && headingOfTurn(counter.rot));
      isAtWork = isBusy;
      if (!serving.till) walked = null;
      else if (!WAYS.some((way) => ctx.player.isDown(way))) walked = 0;
      else if (walked !== null && (walked += dt) > GOES) ctx.player.act({ type: 'till.leave' });
      practice.frame(dt, serving.isAwaited);
      seat.frame(dt, counter);
      lines.frame();
    },
  };
}
