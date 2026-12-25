/** Why something is not seen: the weakest of the factors, for the glasses, and what made the difference for one person, for remarks and for the day sheet. */
import { appetite, order as orderRules, points } from '../../data/attention';
import type { Weakness } from '../state/looks';
import type { World } from './heights';
import { clearFactor } from './kin';
import { lightFactorsNow } from './light';
import { BEFORE_IT, closerLook, heightFactor, type Eyes } from './look';
import { facedUp, faceOf, type Shelf } from './shelves';

export interface Factors {
  height: number;
  facings: number;
  light: number;
  order: number;
  display: number;
  /** Whether it stands where people look for it. */
  clear: number;
}

/** What is good enough: nobody is told that two full slots side by side are too few. */
const GOOD: Record<Exclude<keyof Factors, 'display'>, number> = { height: 0.95, facings: 1.25, light: 1, order: 1, clear: 1 };
/** Below this part of it a factor is worth a word. */
const WEAK = 0.9;
const WORDS = { light: 'dark', order: 'untidy', facings: 'few', clear: 'misplaced' } as const;

/** The factors that belong to a slot, for a pair of eyes; null if it is empty. */
export function factorsOf(world: World, shelf: Shelf, eyes: Eyes): Factors | null {
  const face = faceOf(world, shelf);
  if (!face) return null;
  const light = lightFactorsNow(world)(shelf);
  const clear = clearFactor(world, shelf.side, face.group);
  return { height: heightFactor(shelf.y, eyes), facings: face.facings, light, order: face.order, display: shelf.display, clear };
}

/** Somebody who stands before a shelf and looks for something on it: `keen` says how good the eyes are for it. */
export interface Seeker extends Eyes {
  keen: number;
  /** To them the board at eye level is no reason to complain: it is the best one for most people. */
  isGrownUp: boolean;
}

/** How well somebody sees it who looks along the shelf for it. From 1 on they find it. */
export function chanceOf({ height, facings, light, order, display, clear }: Factors, { keen }: Seeker): number {
  const gain = height * facings * closerLook(facings, light) * light * order * display * clear * keen * BEFORE_IT * appetite.wanted;
  return (gain * points.sought) / points.notice;
}

/** The boards on which goods are at eye level for most people: metres above the floor of the middle of the goods. */
const AT_EYES: [from: number, to: number] = [1.27, 1.62];

/**
 * What kept somebody who looked along the shelf from seeing it: not the weakest of the factors, but the one without
 * which they would have found it. If several would have done, the one that is furthest from what is good; and the same
 * if it would have taken more than one. Null if nothing stood in their way.
 */
export function reasonFor(world: World, shelf: Shelf, seeker: Seeker): Weakness | null {
  const now = factorsOf(world, shelf, seeker);
  const tidy = facedUp(world, shelf);
  if (!now || !tidy || chanceOf(now, seeker) >= 1) return null;
  const isAtEyes = seeker.isGrownUp && shelf.y > AT_EYES[0] && shelf.y < AT_EYES[1];
  const chance = (change: Partial<Factors>) => chanceOf({ ...now, ...change }, seeker);
  const inOrder = { facings: tidy.facings, order: tidy.order };
  /** What it is like once that is put right. */
  const remedies: { of: Weakness; good: number; before?: number }[] = [
    { of: 'dark', good: chance({ light: Math.max(now.light, GOOD.light) }) },
    { of: 'untidy', good: chance(inOrder) },
    // Only what facing up does not mend.
    { of: 'few', good: chance({ facings: Math.max(tidy.facings, GOOD.facings), order: 1 }), before: chance(inOrder) },
    { of: 'misplaced', good: chance({ clear: Math.max(now.clear, GOOD.clear) }) },
  ];
  if (!isAtEyes) remedies.push({ of: shelf.y > seeker.best ? 'too_high' : 'too_low', good: chance({ height: 1 }) });
  const helpful = remedies.map(({ of, good, before = chance({}) }) => ({ of, gain: good / before, isEnough: good >= 1 }))
    .filter(({ gain }) => gain > 1).toSorted((a, b) => Number(b.isEnough) - Number(a.isEnough) || b.gain - a.gain);
  return helpful[0]?.of ?? null;
}

/** What stands most in the way of factors that are known, or null if nothing does. `isHigh`: it stands above the height they see best at. */
export function weakestOf({ height, light, order, facings, clear }: Factors, isHigh: boolean): Weakness | null {
  const parts = {
    height: height / GOOD.height,
    light: light / GOOD.light,
    order: (order - orderRules.least / 2) / (GOOD.order - orderRules.least / 2),
    facings: facings / GOOD.facings,
    clear: clear / GOOD.clear,
  };
  const [name, part] = Object.entries(parts).reduce((weakest, one) => (one[1] < weakest[1] ? one : weakest));
  if (part >= WEAK) return null;
  if (name === 'height') return isHigh ? 'too_high' : 'too_low';
  return WORDS[name as keyof typeof WORDS];
}
