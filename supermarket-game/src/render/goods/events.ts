/** What each event about goods sets in motion. Where everything ends says the state, so an event that is missing here only lacks its movement. */
import { packages, products } from '../../data/index';
import type { ProductId } from '../../data/types';
import type { Sim, SimEvent } from '../../sim/types';
import { besideOf } from '../solids/copies';
import type { Cartons } from './cartons';
import { held } from './ease';
import type { Hands, Leave } from './hands';
import { notchesOf } from './notches';
import { LANDS, PUSH, POURS, REACHES, SWAP, SWAP_ALL, SWAP_OUT, SWEEP, sweptAt, TAKE, TAKE_APART } from './pace';
import { BEFORE, copyPose, createPose, type Pose } from './pose';
import type { Slots } from './slots';
import type { Stream } from './stream';
import type { Tags } from './tags';

export interface Actors {
  slots: Slots;
  cartons: Cartons;
  hands: Hands;
  tags: Tags;
  stream: Stream;
}

/** Metres in front of the shelf and below it where things go that are thrown away. */
const AWAY = { ahead: 0.45, down: 0.35 };

export function tellEvent(sim: Sim, { slots, cartons, hands, tags, stream }: Actors, event: SimEvent, now: number, isThere: boolean): void {
  /** Where a unit stands, the direction out of its shelf, and how far it is until it is in front of the edge. */
  const standing = (slot: string, product: ProductId, place: number) => {
    const from = createPose();
    if (!slots.poseOf(slot, product, place, from)) return null;
    const { heading = 0, place: { front } = {} } = slots.get(slot) ?? {};
    const [x, z] = [Math.sin(heading), Math.cos(heading)];
    const { d } = packages.get(products.get(product).package);
    return { from, x, z, out: front ? Math.max(0, (front.x - from.x) * x + (front.z - from.z) * z + d / 2 + BEFORE) : 0 };
  };
  const thrown = ({ from, x, z, out }: Pick<Leave, 'from' | 'x' | 'z' | 'out'>, product: ProductId, delay: number) => {
    const goal = copyPose(from, createPose());
    goal.x += x * AWAY.ahead;
    goal.z += z * AWAY.ahead;
    goal.y -= AWAY.down;
    hands.leave({ product, from, x, z, out, delay, to: (target) => void copyPose(goal, target), shrinks: true }, now);
  };

  switch (event.type) {
    case 'slot.poured': {
      const { slot, carton, places, from } = event;
      const startOf = stream.poured(event);
      const units = places.map((place, i) => {
        const leaves = now + startOf(i);
        return { place, leaves, lands: leaves + POURS };
      });
      slots.expect(slot, units, (i) => (target) => cartons.outOf(carton, from[i] as number, target));
      cartons.keep(carton, from.map((place, i) => ({ place, until: units[i]?.leaves ?? now })));
      return;
    }
    case 'slot.swept': {
      const { slot, product, places, carton, to } = event;
      if (event.total === 0) stream.cleared(event);
      slots.release(slot, places);
      cartons.expect(carton, to.map((place, i) => ({ place, until: now + REACHES + sweptAt(i, places.length) + TAKE })));
      places.forEach((place, i) => {
        const stood = standing(slot, product, place);
        if (stood) hands.leave({ product, ...stood, delay: REACHES + sweptAt(i, places.length), to: (target) => cartons.outOf(carton, to[i] as number, target) }, now);
      });
      return;
    }
    case 'slot.taken': {
      const { slot, product, places, by } = event;
      slots.release(slot, places);
      places.forEach((place, i) => {
        const stood = standing(slot, product, place);
        if (stood) hands.leave({ product, ...stood, delay: (by === 0 ? REACHES : 0) + i * TAKE_APART, isFree: true, to: (target) => hands.handOf(sim.state, by, target) }, now);
      });
      return;
    }
    case 'slot.returned': {
      const { slot, product, places, by } = event;
      const from = createPose();
      const stood = standing(slot, product, places[0] ?? 0);
      if (!stood || !hands.lastOf(product, stood.from, from)) hands.handOf(sim.state, by, from);
      // The hand of the player brings it to the edge and pushes it in.
      const leaves = by === 0 ? now + LANDS - PUSH : now;
      slots.expect(slot, places.map((place) => ({ place, leaves, lands: now + LANDS })), () => (target) => {
        if (stood && by === 0) hands.lastOf(product, stood.from, from);
        copyPose(from, target);
      });
      return;
    }
    case 'slot.faced':
      stream.faced(event);
      slots.renumber(event.slot, event.from, event.to);
      return;
    case 'slots.swapped': {
      const { a, b } = event;
      stream.cleared({ slot: b.slot, tick: event.tick });
      // Both still show what they had.
      const poses = [a, b].map(({ slot }) => {
        const view = slots.get(slot);
        return (view?.stands ?? []).flatMap(({ place }) => {
          const stood = view?.product ? standing(slot, view.product, place) : null;
          return stood ? [stood.from] : [];
        });
      }) as [Pose[], Pose[]];
      for (const { slot } of [a, b]) slots.release(slot, (slots.get(slot)?.stands ?? []).map(({ place }) => place));
      // Two streams, one after the other and at different distances from the shelf, so that they pass each other. Who
      // stands in front leaves first and gets to the back. The first has to wait outside until the others are gone.
      const streams = [{ from: a, to: b, sources: poses[0] }, { from: b, to: a, sources: poses[1] }].filter(({ sources }) => sources.length > 0);
      streams.forEach(({ from, to, sources }, i) => {
        const place = slots.get(from.slot)?.place.front;
        const { product } = to;
        if (!place || !product) return;
        const heading = slots.get(from.slot)?.heading ?? 0;
        const [x, z] = [Math.sin(heading), Math.cos(heading)];
        const isFirst = i === 0 && streams.length > 1;
        const { d, h } = packages.get(products.get(product).package);
        const edge = d * (isFirst ? 2 : 0.5) + 0.03;
        const room = slots.heightOf(from.slot);
        const setsOff = (n: number) => now + i * SWAP + (SWAP_ALL * n) / to.count;
        const units = slots.placesOf(to.slot).toReversed().map((goal, n) => {
          const leaves = setsOff(n) + SWAP_OUT;
          return { place: goal, leaves, lands: leaves + LANDS + (isFirst ? SWAP_ALL : 0) };
        });
        slots.expect(to.slot, units, (n) => (target, time, around) => {
          const stood = sources[n] ?? (sources[0] as Pose);
          const deep = -(stood.x - place.x) * x - (stood.z - place.z) * z;
          const way = held((time - setsOff(n)) / SWAP_OUT) * (edge + deep);
          copyPose(stood, target);
          around.depth = deep - way;
          around.ceiling = room - stood.y + place.y;
          // The first row stands in the light until it goes, and leaves it to the next.
          around.cover = deep - way < d ? -9 : h;
          around.beside = besideOf(1, 1);
          target.x += x * way;
          target.z += z * way;
        });
      });
      return;
    }
    case 'goods.discarded': {
      const { slot, product, count, places, carton } = event;
      if (slot !== null) {
        slots.release(slot, places);
        places.forEach((place, i) => {
          const stood = standing(slot, product, place);
          if (stood) thrown(stood, product, (i * SWEEP) / places.length);
        });
      } else if (carton !== null) {
        cartons.lastPlaces(carton, count).forEach((pose, i) => thrown({ from: pose, x: 0, z: 0, out: 0 }, product, (i * SWEEP) / count));
      }
      return;
    }
    case 'carton.put':
      if (isThere) cartons.landed(event.carton);
      return;
    case 'carton.opened':
      cartons.opened(event.carton, now);
      return;
    case 'carton.flattened':
      cartons.flattened(event.carton, event.by, now);
      return;
    case 'cards.dropped':
      if (event.piece !== null) cartons.tossed(event.by, event.count, event.piece, event.inside, now);
      else cartons.left(event.by, event.count, now);
      return;
    case 'price.changed': {
      const { cause, slot, product, from, to } = event;
      tags.check(cause === 'hand' && slot !== null ? { product, count: notchesOf(from, to).count } : undefined);
      return;
    }
    case 'price.ruled':
    case 'costs.changed':
      tags.check();
      return;
  }
}
