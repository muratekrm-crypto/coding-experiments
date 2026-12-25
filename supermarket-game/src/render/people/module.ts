/**
 * Offers `ctx.view.people`: everybody of the simulation, on the screen. Reads the bodies after every tick and moves what
 * is drawn between two ticks; changes nothing in the world.
 */
import { Matrix4, type Vector3 } from 'three';
import type { Ctx, Module } from '../../app';
import { furniture, materials, street } from '../../data/index';
import { roomNear } from '../../sim/nav/floor';
import type { Body } from '../../sim/state/people';
import { findSlot, frontOf, type Piece } from '../../sim/state/shop';
import { visitOf } from '../../sim/state/tills';
import type { WorldState } from '../../sim/types';
import { loadPack } from '../pack';
import { createShapes, type Shapes } from '../solids/shapes';
import { loosenBelongings } from './belongings';
import { createCast, loosenEyes, type PeopleMeta } from './cast';
import { createCrowd, type Crowd } from './crowd';
import type { Somebody, Surroundings } from './gaze';
import { createKit } from './kit';
import { counterAt, thingAt } from './things';
import { TICK, type Plan } from './track';
import type { People } from './types';

export interface PeopleOptions {
  /** Other bodies than those of the simulation, for stages. */
  bodies?: (ctx: Ctx) => { all: readonly Body[]; plans: Record<number, Plan | undefined>; tick: number };
}

/** Metres from a stack of baskets at which a hand goes for it on the way out: with one step it is there. */
const NEAR_STACK = 1.3;
/** Metres from the pavement down to the cobbles. */
const KERB = 0.12;

export function floorAt(x: number, z: number): number {
  const { cobbles: [from, to], sideStreet: [left, right] } = street;
  return (z > from && z < to) || (z <= from && x > left && x < right) ? -KERB : 0;
}

/** Metres from the player to an eye that is still theirs: they lean over the counter. */
const LEANS = 1.2;

/** Where the player is in this picture; null as long as one looks from somewhere else. */
function playerIn({ sim: { state: { player } }, view: { eye: { position } } }: Ctx): Vector3 | null {
  return !player.bot && position.y < 2.2 && Math.hypot(position.x - player.x, position.z - player.z) < LEANS ? position : null;
}

export function createPeople({ bodies }: PeopleOptions = {}): Module {
  let crowd: Crowd | null = null;
  let shapes: Shapes | null = null;
  const others: Somebody[] = [];
  let ctxNow: Ctx;
  /** Who has gone for the stack on the way out already. */
  const returning = new Set<number>();
  const around: Surroundings = {
    tick: 0,
    others,
    slotAt(id) {
      const found = findSlot(ctxNow.sim.state.shop, id);
      if (!found) return null;
      const { x, y, z } = frontOf(found.piece, found.level, found.index);
      return { x, y: y + 0.12, z };
    },
    thingAt: (at) => thingAt(ctxNow.sim.state.shop, at),
    counterAt: (at) => counterAt(ctxNow.sim.state, at),
    gazeOf(id) {
      // Only shoppers have a mind; whoever has none looks where they like.
      const { shoppers } = ctxNow.sim.state as { shoppers?: Record<number, { gaze?: string | null } | undefined> };
      return shoppers?.[id]?.gaze ?? null;
    },
  };

  function follow(ctx: Ctx): void {
    if (!crowd) return;
    const { state } = ctx.sim;
    const { all, plans, tick } = bodies ? bodies(ctx) : { all: Object.values(state.bodies), plans: state.walking.walks, tick: state.tick };
    others.length = 0;
    const { player } = state;
    others.push({ id: 0, x: player.x, z: player.z, eye: player.crouched ? 1.1 : 1.62, squeezes: false });
    for (const { id, x, z, eye, gait } of all) others.push({ id, x, z, eye, squeezes: gait === 'squeeze' });
    around.tick = tick;
    crowd.tick(tick, all, plans, around, bodies ? undefined : state.faces.of);
    putBack(state);
  }

  const spot = new Matrix4();
  const bringBasket: People['bringBasket'] = (id, way, { x, y, z, heading = 0 }) => {
    spot.makeRotationY(heading).setPosition(x, y, z);
    crowd?.actors.get(id)?.bringBasket(spot, way === 'to', ctxNow.sim.state.walking.walks[id]?.post);
  };

  /** Where the basket on top of a stack stands. */
  const onTop = ({ kind, x, z, rot }: Piece) => ({ x, y: furniture.get(kind).h - 0.2, z, heading: (rot * Math.PI) / 2 });

  /** Whoever leaves with an empty basket puts it back in passing. The simulation has it on their arm until they are out of the door, and from there no hand gets to the stack. */
  function putBack({ shoppers, shop, bodies: there }: WorldState): void {
    for (const id of returning) if (shoppers[id]?.doing !== 'leaves') returning.delete(id);
    for (const { id, doing } of Object.values(shoppers)) {
      const body = doing === 'leaves' && !returning.has(id) ? there[id] : undefined;
      if (body?.hands.left?.kind !== 'basket' || body.hands.left.goods.length > 0) continue;
      const stack = Object.values(shop.furniture).find(({ kind, x, z }) => kind === 'basket_stack' && Math.hypot(x - body.x, z - body.z) < NEAR_STACK);
      if (!stack) continue;
      returning.add(id);
      bringBasket(id, 'to', onTop(stack));
    }
  }

  /** Seconds until the hand has the bag. */
  function untilBag(id: number): number {
    const { state } = ctxNow.sim;
    const busy = visitOf(state, id)?.visit.busy ?? 0;
    return Math.max(TICK, (busy - state.tick - 1) * TICK);
  }
  const bringBag: People['bringBag'] = (id, { x, y, z, heading = 0 }) => {
    const actor = crowd?.actors.get(id);
    spot.makeRotationY(heading).setPosition(x, y, z);
    actor?.bringBag(spot, actor.hasBagOn ? TICK : untilBag(id));
  };

  return {
    id: 'people',
    needsView: true,

    async init(ctx) {
      ctxNow = ctx;
      const pack = await loadPack<PeopleMeta>('packs/people.wasm');
      loosenEyes(pack, [materials.get('eye').number, materials.get('paper').number]);
      loosenBelongings(pack);
      shapes = createShapes(['position', 'normal', 'uv', 'mat', 'joints', 'weights']);
      shapes.add(pack);
      const made = createCrowd(ctx.view, createKit(createCast(pack)), shapes, floorAt, { freeAt: (x, z) => roomNear(ctx.sim.derived.walkFloor, x, z), player: () => playerIn(ctx) });
      crowd = made;
      ctx.view.people = {
        has: (id) => made.actors.has(id),
        place: (id) => made.actors.get(id)?.drawn ?? null,
        highlight: made.highlight,
        show: made.show,
        lend: made.lend,
        voice: made.voice,
        brows: made.brows,
        lookAt(id, at) {
          const actor = made.actors.get(id);
          if (actor) actor.lookAt = at;
        },
        bringBasket,
        bringBag,
        socket: made.socket,
        handOver: (id, product, target) => made.actors.get(id)?.hands.load.handOver(product, target) ?? false,
        countsOut(id, pieces, every) {
          const actor = made.actors.get(id);
          actor?.hands.countsOut(pieces, every, actor.time);
        },
      };
    },

    reset(ctx) {
      crowd?.clear();
      follow(ctx);
    },

    tick(ctx) {
      follow(ctx);
    },

    event(ctx, event) {
      if (event.type === 'till.paid') {
        // The bag stands on the edge of the counter by now, where the basket was.
        const body = ctx.sim.state.bodies[event.customer];
        const counter = body && counterAt(ctx.sim.state, body);
        // Unless somebody has said already where it is.
        if (!counter || crowd?.actors.get(event.customer)?.goesForBag !== false) return;
        const { x, y, z, turn } = counter.basket;
        bringBag(event.customer, { x, y, z, heading: turn });
        return;
      }
      const { type, id, piece } = event as { type: string; id?: number; piece?: number };
      if (id === undefined) return;
      // The minds say it when something has caught the eye of a shopper.
      if (type === 'shopper.noticed') crowd?.actors.get(id)?.notice();
      if (type !== 'basket.taken') return;
      const stack = piece === undefined ? undefined : ctx.sim.state.shop.furniture[piece];
      if (!stack) return;
      if (type === 'basket.taken') bringBasket(id, 'from', onTop(stack));
    },

    frame(_ctx, _dt, alpha) {
      crowd?.frame(around.tick, alpha);
    },
  };
}

export const people = createPeople();
