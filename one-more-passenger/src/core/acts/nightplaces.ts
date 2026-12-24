import { Rng } from '../../engine/rng.ts';
import { DISTRICTS, type District, type Giant } from '../data/act4.ts';
import { BEHIND, GUESTS, NIGHT, NOUNS, PAIRS, VISITORS, WISHES, WITH, type Visitor, type WishDef } from '../data/night.ts';
import type { City } from './city.ts';
import type { RuleId } from './cityrules.ts';

// Who waits where at night. All of it follows from the seed and the number of the stop, so none of it is in the save.

/** A giant of the night: any number of guests, and maybe one of the strange ones. */
export interface NightGiant extends Giant {
  guests: readonly RuleId[];
  visitor?: Visitor;
}
export interface NightDistrict extends District {
  giants: readonly NightGiant[];
}

/** What the night adds to the state of the city. */
export interface Night {
  seed: number;
  /** Seconds until dawn; below 0 it has dawned. */
  left: number;
  /** Seconds that the door has been open since. */
  grace: number;
  /** The how manieth stop this is, from 0. */
  leg: number;
  /** Where the bus has been in this round: it comes to each of the ten once. */
  been: string[];
  /** On the road: where it could go. */
  offers: string[];
  /** People who are home. */
  home: number;
  wishes: Wish[];
  /** What the wishes hang on. Keys that begin with a full stop are for one trip. */
  tally: Record<string, number>;
}
export interface Wish {
  id: string;
  n: number;
  /** 0 = still open, 1 = granted, -1 = it can no longer come true. */
  state: number;
}

/** Undefined in the story: the city has never heard of any of this. */
export const nightOf = (s: City): Night | undefined => (s as City & { night?: Night }).night;

/** The ten districts as they are in the story, or as they are at this stop of the night. On the road: at the next one. */
export function districtsOf(s: City): readonly District[] {
  const night = nightOf(s);
  return night ? stopsOf(night.seed, night.leg + (s.at === null ? 1 : 0)) : DISTRICTS;
}
export const districtAt = (s: City): District | undefined => (s.at === null ? undefined : districtsOf(s).find((d) => d.id === s.at));

const KEEP = 32;
const known = new Map<string, readonly NightDistrict[]>();
/** The ten of them at this stop of this night: the same ones each time that one asks. */
export function stopsOf(seed: number, leg: number): readonly NightDistrict[] {
  const key = `${seed} ${leg}`;
  let list = known.get(key);
  if (!list) {
    if (known.size >= KEEP) known.clear();
    known.set(key, (list = DISTRICTS.map((d) => dress(d, seed, leg))));
  }
  return list;
}

function dress(d: District, seed: number, leg: number): NightDistrict {
  const r = new Rng(`night ${seed} ${leg} ${d.id}`);
  const may = GUESTS[d.rule];
  const guest = r.pick(may);
  const seconds = PAIRS.flatMap(([a, b]) => (a === guest && may.includes(b) ? [b] : b === guest && may.includes(a) ? [a] : []));
  const strange = r.shuffle([...(VISITORS as readonly Visitor[]).filter((v) => v.kind === d.kind)]);
  const giants = Array.from({ length: NIGHT.giants }, (_, i): NightGiant => {
    const visitor = leg >= NIGHT.strangeFrom && r.chance(NIGHT.odd[i]! + NIGHT.odder * leg) ? strange.pop() : undefined;
    const two = leg >= NIGHT.twoFrom && i >= 2 && seconds.length > 0 && r.chance(0.5);
    const guests = two ? [guest, r.pick(seconds)] : [guest];
    const people = Math.round((NIGHT.people * NIGHT.later ** leg * NIGHT.behind ** i * r.range(0.9, 1.1) * (visitor?.size ?? 1)) / 10) * 10;
    const plain = WITH[guest].replace('{}', NOUNS[d.kind]!).replace(/^A ([aeiou])/, 'An $1');
    return { name: visitor?.name ?? (BEHIND[i] || plain), people, guests, ...(visitor && { visitor }) };
  });
  return { ...d, giants, size: NIGHT.bite * Math.sqrt(d.size) * (NIGHT.slow[d.rule] ?? 1) };
}

/** Three wishes, one of each row, and how much of it. */
export function wishesOf(seed: number): Wish[] {
  const r = new Rng(`wishes ${seed}`);
  return [0, 1, 2].map((row) => {
    const wish = r.pick((WISHES as readonly WishDef[]).filter((x) => x.row === row));
    return { id: wish.id, n: r.pick(wish.n), state: 0 };
  });
}
/** Up to three districts that the bus has not been to in this round. */
export function offersOf(seed: number, leg: number, been: readonly string[]): string[] {
  const left = DISTRICTS.map((d): string => d.id).filter((id) => !been.includes(id));
  return new Rng(`offers ${seed} ${leg}`).shuffle(left).slice(0, NIGHT.offers);
}
