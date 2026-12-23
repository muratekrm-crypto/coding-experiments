/**
 * Strips of coloured paper in the rails of shelves: here is room for what is in the hands. They unfold where one comes near
 * and are gone when the hands are empty.
 */
import { Matrix4 } from 'three';
import type { SlotPlace, SlotPlaces } from '../../sim/state/displays';
import type { Furniture } from '../furniture';
import type { Solid, Solids } from '../solids/solids';
import { arrive } from './ease';
import { STRIP_SHAPE } from './plates';
import { onRail } from './rail';

/** How well a place suits: it holds the same already or is kept for it, it is free, or it is the one aimed at. */
export type Suit = 'own' | 'free' | 'aimed';

/** Share of the height of the rail, and how much it shines by itself: under a board it is dark. */
const LOOKS = {
  own: { high: 1, glow: 0.42, ink: 'lamp' },
  free: { high: 0.4, glow: 0.2, ink: 'butter' },
  aimed: { high: 1, glow: 0.85, ink: 'lamp' },
} as const;
/** Seconds in which one unfolds or folds up. */
const UNFOLDS = 0.16;
/** Metres that stay free at both ends, and before the face of the rail: behind the tag. */
const [ENDS, BEFORE] = [0.012, 0.004];

interface Strip {
  solid: Solid;
  rest: Matrix4;
  w: number;
  suit: Suit;
  /** Heights as shares of the rail, and when it began to change. */
  from: number;
  to: number;
  since: number;
}

export interface Strips {
  /** From now on these places have one and no others. */
  show(suits: ReadonlyMap<string, Suit>): void;
  follow(places: SlotPlaces, now: number): void;
  reset(): void;
  isCalm: boolean;
  readonly count: number;
}

export function createStrips(solids: Solids, furniture: Furniture): Strips {
  const all = new Map<string, Strip>();
  let wanted: ReadonlyMap<string, Suit> = new Map();
  let known: SlotPlaces | null = null;
  const [stretch, spot] = [new Matrix4(), new Matrix4()];

  const highAt = ({ from, to, since }: Strip, now: number) => (strips.isCalm ? to : from + (to - from) * arrive((now - since) / UNFOLDS));

  function dress({ solid }: Strip, suit: Suit): void {
    solid.paint([LOOKS[suit].ink]);
    solid.glow(LOOKS[suit].glow);
  }

  function add(id: string, place: Readonly<SlotPlace>, suit: Suit, now: number): void {
    const rest = onRail(furniture, place, 0, BEFORE, new Matrix4());
    const one: Strip = { solid: solids.add(STRIP_SHAPE, spot.identity(), { shadow: false }), rest, w: place.w - 2 * ENDS, suit, from: 0, to: LOOKS[suit].high, since: now };
    dress(one, suit);
    all.set(id, one);
  }

  const strips: Strips = {
    isCalm: false,
    show(suits) {
      wanted = suits;
    },
    follow(places, now) {
      if (places !== known) {
        // The furniture has been moved.
        known = places;
        strips.reset();
      }
      for (const [id, suit] of wanted) {
        const [one, place] = [all.get(id), places.get(id)];
        if (!place) continue;
        if (!one) add(id, place, suit, now);
        else if (one.suit !== suit || one.to === 0) {
          Object.assign(one, { from: highAt(one, now), to: LOOKS[suit].high, since: now, suit });
          dress(one, suit);
        }
      }
      for (const [id, one] of all) {
        if (one.to > 0 && !wanted.has(id)) Object.assign(one, { from: highAt(one, now), to: 0, since: now });
        const isDone = strips.isCalm || now - one.since >= UNFOLDS;
        if (one.to === 0 && isDone) {
          one.solid.remove();
          all.delete(id);
        } else if (!isDone || one.since === now || one.from !== one.to) {
          one.solid.moveTo(spot.multiplyMatrices(one.rest, stretch.makeScale(one.w, Math.max(0.02, highAt(one, now)), 1)));
          if (isDone) one.from = one.to;
        }
      }
    },
    reset() {
      for (const { solid } of all.values()) solid.remove();
      all.clear();
    },
    get count() {
      return all.size;
    },
  };
  return strips;
}
