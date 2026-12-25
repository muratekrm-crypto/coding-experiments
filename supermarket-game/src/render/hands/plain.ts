/**
 * What the hands do for everything the player does already, hung on the events of the simulation: so they are alive before
 * stocking and looking have verbs of their own. Whoever writes such a verb plays its action there, and takes its line out
 * of this file. The till is in src/game/till.
 */
import { Matrix4 } from 'three';
import type { Ctx } from '../../app';
import { cartonPacking, slotPacking } from '../../data/fitting';
import { packages, products } from '../../data/index';
import type { ProductId } from '../../data/types';
import { isAimedAt, isThrown, letsGo } from '../../game/player';
import { HANGS } from '../../game/things/sign';
import { beside } from '../../game/stock/along';
import { headingOfTurn } from '../../shared/heading';
import { findSlot, placeInRack, type CartonPlace } from '../../sim/state/shop';
import { inCage } from '../goods/cards';
import { sweptAt } from '../goods/pace';
import { createPose, poseOf, within } from '../goods/pose';
import { createStream } from '../goods/stream';
import type { SimEvent } from '../../sim/types';
import type { Hands, Place, Target } from './types';

type By<K extends SimEvent['type']> = Extract<SimEvent, { type: K }>;

/** Metres from the middle of the front edge of a slot to its price, as src/game/things/slots.ts has it. */
export const TAG = { below: 0.02, before: 0.012, w: 0.052, h: 0.032 };
/** The sign in the shop door, and how far the middle of what turns is over the middle of the board. */
const SIGN = { w: 0.3, h: 0.225, up: 0.04 };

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

function pointAt({ elements }: Matrix4): Place {
  const [x, y, z] = elements.slice(12) as [number, number, number];
  return { x, y, z };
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

const atFeet = ({ player: { eye, pose } }: Ctx): Place => ({ x: eye.x + Math.sin(pose.heading) * 0.8, y: eye.y - 0.9, z: eye.z + Math.cos(pose.heading) * 0.8 });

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
      if (!place) hands.play(action, letsGo(ctx) === null ? {} : { to: aimed(ctx, 'floor', 'furniture') ?? atFeet(ctx) });
      else {
        // One that stands somewhere is worked on from above.
        const { w, h } = cartonPacking(event.product);
        const { x, y, z } = place;
        hands.play(action, { target: { x, y: y + h, z }, size: { w, h } });
      }
      return;
    }
    case 'cards.dropped':
      // The hands that fold the last one let all of them go.
      if (letsGo(ctx) === null) hands.play('drop', { target: inCageOf(ctx, event) ?? aimed(ctx, 'floor') ?? atFeet(ctx) });
      return;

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
      const { aim, things, isAtSign } = ctx.player;
      if (aim?.target.kind !== 'sign' && !isAtSign) return;
      // The leaf goes the last bit of its way under the hand.
      const [box] = isAtSign ? [{ ...HANGS, heading: 0 }] : (things.of('sign')?.boxes(ctx, 1) ?? []);
      if (!box) return;
      // The door turns the sign itself, as quickly as the hand. The leaf may stand open.
      const { x, y, z, heading } = box;
      if (event.to === 'open' || event.to === 'closing') hands.play('flip', { target: { x, y: y + SIGN.up, z, heading: heading + Math.PI }, size: SIGN, hand: event.to === 'open' ? 'right' : 'left' });
      return;
    }
    default:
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
