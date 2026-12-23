/**
 * What the hands do for everything the player does already, hung on the events of the simulation: so they are alive before
 * stocking, serving and looking have verbs of their own. Whoever writes such a verb plays its action there, and takes
 * its line out of this file.
 */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import { cartonPacking, slotPacking } from '../../data/fitting';
import { packages, products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { isAimedAt, isThrown } from '../../game/player';
import { beside } from '../../game/stock/along';
import { headingOfTurn } from '../../shared/heading';
import { findSlot, placeInRack, type CartonPlace } from '../../sim/state/shop';
import { standAt } from '../../sim/state/tills';
import { inCage } from '../goods/cards';
import { sweptAt } from '../goods/pace';
import { createPose, poseOf, within } from '../goods/pose';
import { createStream } from '../goods/stream';
import type { RungUp } from '../../sim/systems/tills';
import type { SimEvent } from '../../sim/types';
import type { Hands, Place, Target } from './types';

type By<K extends SimEvent['type']> = Extract<SimEvent, { type: K }>;

/** Metres from the middle of the front edge of a slot to its price, as src/game/things/slots.ts has it. */
export const TAG = { below: 0.02, before: 0.012, w: 0.052, h: 0.032 };
/** The sign in the shop door, and how far its middle is over its socket. */
const SIGN = { w: 0.3, h: 0.225, up: 0.04 };
/** Metres over the counter at which a customer holds out a hand. */
const HAND_AT = 1.08;
/** Metres the lever of the imprinter goes over the card. */
const SLIDES = 0.2;

const matrix = new Matrix4();
const stream = createStream();
const heightOf = (product: ProductId) => packages.get(products.get(product).package).h;

/** The middle of the underside of a unit in a slot. */
function unitIn({ sim: { state, derived } }: Ctx, slot: string, product: ProductId, index: number): Place | undefined {
  const place = derived.slots.get(slot);
  const kind = place && state.shop.furniture[place.piece]?.kind;
  const spot = kind && slotPacking(kind, place.level, product).places[index];
  if (!place || !spot) return undefined;
  const { x, y, z, rot } = place.front;
  const heading = headingOfTurn(rot);
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: x + cos * spot.x + sin * spot.z, y: y + spot.y, z: z - sin * spot.x + cos * spot.z, heading, deep: -spot.z };
}

/** Where a carton stands or lies, on its floor or its board. null in the hands. */
function placeOf({ sim: { state } }: Ctx, at: CartonPlace): Place | null {
  if (at.where === 'floor' || at.where === 'pavement') return { x: at.x, y: at.y, z: at.z, heading: at.heading };
  const rack = at.where === 'rack' && state.shop.furniture[at.piece];
  if (!rack || at.where !== 'rack') return null;
  const { x, y, z, rot } = placeInRack(rack, at.level, at.index);
  return { x, y, z, heading: headingOfTurn(rot) };
}

/** A named point of a piece of furniture. That of a drawer or a lever goes with it. */
export function pointOf(ctx: Ctx, piece: number, name: string): Place | undefined {
  return ctx.view.furniture.get(piece)?.socket(name, matrix) ? pointAt(matrix) : undefined;
}

function pointAt({ elements }: Matrix4, up = 0): Place {
  const [x, y, z] = elements.slice(12) as [number, number, number];
  return { x, y: y + up, z };
}

/** The outermost of the flat cartons in a cage. */
function inCageOf({ view }: Ctx, { piece, inside }: By<'cards.dropped'>): Place | null {
  if (piece === null || !view.furniture.get(piece)?.socket('cards', matrix)) return null;
  const { x, y, z } = within(poseOf(matrix.elements, createPose()), inCage(inside - 1, createPose()), createPose());
  return { x, y, z, heading: Math.atan2(matrix.elements[8], matrix.elements[10]) };
}

/** What the player looks at, if it is one of these. */
function aimed({ player: { aim } }: Ctx, ...kinds: string[]): Place | null {
  return aim && kinds.includes(aim.target.kind) ? { ...aim.at } : null;
}

export function playPlainly(ctx: Ctx, hands: Hands, event: SimEvent): void {
  if ('by' in event && event.by !== 0) return;
  switch (event.type) {
    case 'carton.taken':
      hands.play('take');
      return;
    case 'carton.put':
      if (!isThrown(ctx)) hands.play('put', { target: placeOf(ctx, event.at) ?? undefined });
      return;
    case 'carton.stored':
      hands.play('store', { target: placeOf(ctx, event.at) ?? undefined });
      return;
    case 'carton.opened':
    case 'carton.flattened': {
      const place = placeOf(ctx, event.at);
      const action = event.type === 'carton.opened' ? 'open' : 'flatten';
      if (!place) hands.play(action);
      else {
        // One that stands somewhere is worked on from above.
        const { w, h } = cartonPacking(event.product);
        const { x, y, z } = place;
        hands.play(action, { target: { x, y: y + h, z }, size: { w, h } });
      }
      return;
    }
    case 'cards.dropped': {
      const { eye, pose } = ctx.player;
      hands.play('drop', {
        target: inCageOf(ctx, event) ?? aimed(ctx, 'floor') ?? { x: eye.x + Math.sin(pose.heading) * 0.8, y: eye.y - 0.9, z: eye.z + Math.cos(pose.heading) * 0.8 },
      });
      return;
    }

    case 'slot.poured':
    case 'slot.swept': {
      const { slot, product, places } = event;
      const isPour = event.type === 'slot.poured';
      const startOf = isPour ? stream.poured(event) : (i: number) => sweptAt(i, places.length);
      if (!isPour && event.total === 0) stream.cleared(event);
      places.forEach((place, i) => hands.play(isPour ? 'pour' : 'sweep', {
        target: unitIn(ctx, slot, product, place), product, inCarton: (isPour ? event.from : event.to)[i], later: startOf(i),
      }));
      return;
    }
    case 'slots.swapped':
      stream.cleared({ slot: event.b.slot, tick: event.tick });
      return;
    case 'slot.faced':
      stream.faced(event);
      // Pushed to the front by what was poured behind them.
      if (!event.isFull) face(ctx, hands, event);
      return;
    case 'slot.reserved': {
      // The card that says so stands a little behind the edge.
      const front = isAimedAt(ctx, event.slot) && ctx.sim.derived.slots.get(event.slot)?.front;
      if (front) hands.play('tap', { target: { x: front.x, y: front.y + 0.04, z: front.z, heading: headingOfTurn(front.rot) } });
      return;
    }
    case 'slot.taken':
      if (event.into === 'hand') hands.play('pick', { target: unitIn(ctx, event.slot, event.product, event.places[0] ?? 0), product: event.product });
      return;
    case 'slot.returned':
      hands.play('place', { target: unitIn(ctx, event.slot, event.product, event.places[0] ?? 0), product: event.product });
      return;
    case 'price.changed': {
      const front = event.cause === 'hand' && event.slot && ctx.sim.derived.slots.get(event.slot)?.front;
      if (!front) return;
      const heading = headingOfTurn(front.rot);
      hands.play('price', {
        target: { x: front.x + Math.sin(heading) * TAG.before, y: front.y - TAG.below, z: front.z + Math.cos(heading) * TAG.before, heading },
        size: TAG, way: event.to > event.from ? 1 : -1,
      });
      return;
    }

    case 'furniture.switched': {
      const target = aimed(ctx, 'furniture');
      if (target) hands.play('tap', { target });
      return;
    }
    case 'radio.switched':
      hands.play('tap', { target: radio(ctx, 'keys_on') });
      return;
    case 'radio.turned':
      hands.play('turn', { target: radio(ctx, 'volume') });
      return;
    case 'phase.changed': {
      // At closing time it turns by itself.
      if (!aimed(ctx, 'door') || !ctx.view.doors.get('shop_door')?.socket('sign', matrix)) return;
      // The door turns the sign itself, as quickly as the hand.
      if (event.to === 'open' || event.to === 'closing') hands.play('flip', { target: { ...pointAt(matrix, SIGN.up), heading: Math.PI }, size: SIGN, hand: event.to === 'open' ? 'right' : 'left' });
      return;
    }
    default:
      serve(ctx, hands, event);
  }
}

function radio(ctx: Ctx, name: string): Target | undefined {
  const solid = ctx.view.furniture.radio;
  return solid?.socket(name, matrix) ? pointAt(matrix) : (aimed(ctx, 'radio') ?? undefined);
}

function face(ctx: Ctx, hands: Hands, { slot, product, to }: By<'slot.faced'>): void {
  const found = findSlot(ctx.sim.state.shop, slot);
  const front = ctx.sim.derived.slots.get(slot)?.front;
  const packing = found && slotPacking(found.piece.kind, found.level, product);
  if (!front || !packing) return;
  // All of the front row that came forward, and over the upper ones if they are stacked.
  const row = to.map((index) => packing.places[index]).filter((place) => place !== undefined);
  const place = ctx.sim.derived.slots.get(slot);
  const { aim } = ctx.player;
  // The hand is where one looks.
  const x = place && aim && 'slot' in aim.target && aim.target.slot === slot ? beside(place, aim.at) : row.reduce((sum, { x: right }) => sum + right, 0) / Math.max(1, row.length);
  const top = Math.max(0, ...row.map(({ y }) => y)) + heightOf(product);
  const heading = headingOfTurn(front.rot);
  hands.play('face', {
    target: { x: front.x + Math.cos(heading) * x, y: front.y, z: front.z - Math.sin(heading) * x, heading }, size: { w: 0.1, h: top },
  });
}

/* ------------------------------------------------------------------ behind the counter */

const KEYS = 6;
const isCoin = (piece: number) => piece < 500;

function serve(ctx: Ctx, hands: Hands, event: SimEvent): void {
  const at = (name: string) => ('till' in event ? pointOf(ctx, event.till, name) : undefined);
  switch (event.type) {
    case 'till.rung':
      ring(ctx, hands, event);
      return;
    case 'till.setAside':
      // Behind the till, out of the way.
      hands.play('scan', { target: event.point, over: at('scanner'), to: at('receipt'), product: event.product });
      return;
    case 'till.given':
    case 'till.takenBack': {
      const drawer = at(`cash_${event.piece}`);
      hands.play(isCoin(event.piece) ? 'coin' : 'note', event.type === 'till.given' ? { target: drawer } : { target: drawer, to: drawer });
      return;
    }
    case 'till.cardLaid':
      hands.play('card', { target: at('tray'), to: at('card') });
      return;
    case 'till.leverPulled':
      lever(ctx, hands, event.till);
      return;
    case 'till.slipTorn':
      hands.play('tear', { target: at('slip') });
      return;
    case 'till.paid': {
      const piece = ctx.sim.state.shop.furniture[event.till];
      if (event.change.length > 0 && piece) hands.play('give', { to: { ...standAt(piece, 'customer'), y: HAND_AT } });
      return;
    }
    default:
  }
}

function ring(ctx: Ctx, hands: Hands, { till, how, product, units, count }: RungUp): void {
  const target = units[0]?.point;
  if (how === 'type') hands.play('press', { target: pointOf(ctx, till, `key_${(count % KEYS) + 1}`) });
  else hands.play('scan', { target, over: pointOf(ctx, till, how === 'weigh' ? 'scale' : 'scanner'), to: pointOf(ctx, till, 'bag'), product });
}

/** The hand holds the knob, and the lever goes with it over the card and back. */
function lever(ctx: Ctx, hands: Hands, till: number): void {
  const solid = ctx.view.furniture.get(till);
  hands.play('pull', { target: () => pointOf(ctx, till, 'lever') ?? { x: 0, y: 0, z: 0 }, moves: (share) => solid?.move('lever', SLIDES * share) });
}
