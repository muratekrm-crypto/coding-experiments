import type { Effect, Offer, PartDef, Sight } from '../../src/core/index.ts';
import type { Rng } from '../../src/engine/rng.ts';

// What the bots like. By effects, never by id, so that they cope with parts and kinds of later acts.

type Of<T extends Effect['type']> = Extract<Effect, { type: T }>;

/** About how much more a trip is worth with this effect, as a share. A guess, like that of somebody who has played for a while. */
function gain(e: Effect, see: Sight): number {
  const { sheet } = see.live();
  switch (e.type) {
    case 'mod': {
      const m = e as Of<'mod'>;
      const from = sheet[m.stat];
      const more = ((from + (m.add ?? 0)) * (m.times ?? 1)) / Math.max(1e-9, from) - 1;
      const weight: Partial<Record<typeof m.stat, number>> = {
        room: 1.5, fare: 0.9, hands: 0.35, exhale: 0.5, window: 0.25, shock: -0.4, swing: -0.08, sore: -0.15, settle: 0.25, pace: 0.15, press: 0.1, cheer: 0.25, reach: 0.1,
        salvage: 0.02, scream: 0.05,
      };
      return more * (weight[m.stat] ?? 0) * (m.with === undefined ? 1 : 0.5);
    }
    case 'opening': return 0.12;
    case 'charm': return 0.15;
    case 'tip': return 0.15;
    case 'soothe': return 0.12;
    case 'sigh': return 0.12;
    case 'slick': return 0.08;
    case 'shout': return 0.08;
    case 'space': return 1.5 * (e.times - 1);
    case 'bite': return 0.5 * (e.times - 1);
    default: return 0.1;
  }
}

const score = (part: PartDef, price: number, see: Sight): number => part.effects.reduce((sum, e) => sum + gain(e, see), 0) / price;

type Choice = (see: Sight, dice: Rng) => string | null;

export const taste: Record<'first' | 'fancy' | 'value' | 'late', Choice> = {
  /** Whatever hangs there and can be paid. */
  first: (see) => see.wall.offers.find((o) => o.affordable)?.part.id ?? null,

  /** Something that they have not got yet, rather than more of the same; now and then whatever catches the eye. */
  fancy(see, dice) {
    const can = see.wall.offers.filter((o) => o.affordable);
    if (can.length === 0) return null;
    const fresh = can.filter((o) => o.owned === 0);
    return dice.pick(fresh.length > 0 && dice.chance(0.8) ? fresh : can).part.id;
  },

  /** The most for the money; saves up for up to two trips if that is clearly better. */
  value(see) {
    const worth = (o: Offer): number => score(o.part, o.price, see);
    const near = see.wall.offers.filter((o) => o.trips !== null && o.trips <= 2).sort((a, b) => worth(b) - worth(a));
    const can = near.find((o) => o.affordable);
    if (!can || (near[0] !== can && worth(near[0]!) > 1.5 * worth(can))) return null;
    return can.part.id;
  },

  /** Believes that waiting pays: buys only at a lower price, or when there is money for everything on the wall and still none comes. */
  late: (see, dice) => (see.wall.offers.some((o) => o.full > o.price) || see.wall.offers.every((o) => o.affordable) ? taste.value(see, dice) : null),
};

/** The one within reach who is best now: pays much for little room, and does something that is needed. */
export function favourite(see: Sight): number | undefined {
  const { bus, book } = see;
  const { sheet, crowd } = see.live();
  let best: number | undefined;
  let most = -Infinity;
  bus.queue.slice(0, sheet.reach).forEach((p, i) => {
    let x = p.fare - p.load * (0.6 + crowd) - 0.12 * i;
    for (const e of book.kinds.get(p.kind)?.effects ?? []) {
      if (e.type === 'soothe') x += crowd;
      if (e.type === 'sigh') x += 0.5;
      if (e.type === 'slick') x += 0.4 + crowd;
      if (e.type === 'hiccup') x -= crowd;
      if (e.type === 'mod') x += 8 * gain(e, see);
    }
    if (book.kinds.get(p.kind)?.shock === 0) x += crowd;
    if (x > most) [best, most] = [p.id, x];
  });
  return best;
}
