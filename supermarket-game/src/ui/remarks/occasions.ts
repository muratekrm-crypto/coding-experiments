/** What happens in the shop, and who has something to say about it. Knows rules and events, no page, no sound. */
import { TICK } from '../../app';
import { chance, type Rng } from '../../shared/rng';
import { priceOf } from '../../sim/state/prices';
import type { SimEvent, WorldState } from '../../sim/types';
import type { SoundName } from '../../audio/voice/wordless';
import type { Occasion } from './words';

/** Metres from which a slip can be read. */
export const READABLE = 7;

export interface Utterance {
  /** The number of the body; 0 is the player, who only hums. */
  id: number;
  /** The small one in the pram says it. */
  isChild?: true;
  /** Seconds until it is said. Dropped if the same person says something else before. */
  after?: number;
  say?: Occasion;
  sound?: SoundName;
  /** Who is read first, if there are too many: 3 is meant for the player, 2 something is wrong, 1 is only nice. */
  use: number;
}

const PLEASANT = new Set(['cheap', 'surprise', 'found', 'delighted', 'thanks']);

/** Seconds until a hand that is on its way to the shelf is at the goods. What one says of them comes with the touch, not with the look. */
function untilTouch({ bodies, tick }: WorldState, id: number): number {
  const gesture = bodies[id]?.gesture;
  if (gesture?.kind !== 'reach' || gesture.duration === null) return 0;
  return Math.max(0, gesture.start + gesture.duration - tick) * TICK;
}

/** `rng` decides what is said only now and then. */
export function occasionsOf(event: SimEvent, state: WorldState, rng: Rng): Utterance[] {
  const about = (id: number, occasion: Omit<Occasion, 'person' | 'kind'>): Occasion => {
    const body = state.bodies[id];
    return {
      person: body?.person ?? null,
      kind: state.shoppers[id]?.kind ?? body?.look.split('-')[0] ?? null,
      hour: state.clock.time / 3600,
      ...occasion,
    };
  };
  const says = (id: number, occasion: Omit<Occasion, 'person' | 'kind'>, use: number, rest: Partial<Utterance> = {}): Utterance[] => [{ id, say: about(id, occasion), use, ...rest }];
  /** Somebody's turn at the till: now and then with a word, and at our own we hum an answer. */
  const stepsUp = (till: number, id: number, after: number): Utterance[] => {
    const isOurs = state.tills[till]?.operator === 0;
    if (!chance(rng, isOurs ? 0.5 : 0.2)) return [];
    return [...says(id, { key: 'steps_up' }, isOurs ? 2 : 1, { after }), ...(isOurs ? [{ id: 0, sound: 'mhm' as const, use: 0, after: after + 1.2 }] : [])];
  };

  switch (event.type) {
    case 'shopper.remarked': {
      const { id, key, product, group, reason } = event;
      const isOutside = (state.bodies[id]?.z ?? 0) > 0;
      const price = product && (key === 'dear' || key === 'cheap') ? priceOf(state, product) : null;
      const use = key === 'waiting' || (key === 'asks' && state.shoppers[id]?.helper === 0) ? 3 : PLEASANT.has(key) ? 1 : 2;
      // Who has asked somebody else hears the answer first.
      const after = key === 'thanks' ? 0.9 : product ? untilTouch(state, id) : 0;
      return says(id, { key, product, group, reason, price, at: isOutside ? 'outside' : 'inside' }, use, after > 0 ? { after } : {});
    }
    case 'shopper.helped': {
      const { by, knows } = event;
      // We nod and point; how much we know the others hear.
      return by === 0 ? [{ id: 0, sound: knows ? 'mhm' : 'hm', use: 0 }] : says(by, { key: knows ? 'shows' : 'unsure' }, 2);
    }
    case 'shopper.noticed': {
      const { id, product, isWanted, child } = event;
      if (child) return chance(rng, 0.12) ? says(id, { key: 'points', product }, 1, { isChild: true }) : [];
      if (isWanted) return chance(rng, 0.14) ? [{ id, sound: 'hm', use: 0 }] : [];
      return chance(rng, 0.05) ? [{ id, sound: chance(rng, 0.5) ? 'ooh' : 'hm', use: 0 }] : [];
    }
    case 'walk.excused':
      return event.to === 0 ? says(event.id, { key: 'excuse' }, 3) : chance(rng, 0.2) ? says(event.id, { key: 'excuse' }, 1) : [];
    case 'till.mistaken': {
      const { customer, mistake, product } = event;
      if (mistake === 'over_kept') return [];
      const key = ({ wrong_key: 'misread', price_high: 'price_high', price_low: 'price_low', short: 'short', over: 'too_much' } as const)[mistake];
      return says(customer, { key, product }, 3);
    }
    case 'till.declined':
      return says(event.customer, { key: 'leaves_out', product: event.product, reason: event.why === 'too_dear' ? 'purse' : null }, 3);
    case 'till.waited':
      return [{ id: event.customer, sound: event.sign === 1 ? 'hm' : event.sign === 2 ? 'sigh' : 'tut', use: 2 }];
    case 'till.joined':
      return event.place === 0 ? stepsUp(event.till, event.customer, 0.5) : [];
    case 'till.done': {
      const { till, customer, outcome, record } = event;
      const next = state.tills[till]?.visits.find(({ stage }) => stage !== 'goodbye');
      const others = next ? stepsUp(till, next.customer, 1.7) : [];
      // What the visit was like is worth more than a goodbye: a remark that follows takes its place.
      if (outcome === 'impatient') return [...says(customer, { key: 'gives_up' }, 3, { after: 0.3 }), ...others];
      if (outcome !== 'paid') return others;
      if (record.neat && chance(rng, 0.25)) return [...says(customer, { key: 'neat' }, 2, { after: 0.3 }), ...others];
      return chance(rng, 0.5) ? [...says(customer, { key: 'goodbye' }, 2, { after: 0.3 }), ...others] : others;
    }
    default:
      return [];
  }
}
