/** Why something is not seen: the weakest of the factors, for remarks, for the glasses and for the day sheet. */
import { order as orderRules } from '../../data/attention';
import type { Weakness } from '../state/looks';
import type { World } from './heights';
import { clearFactor } from './kin';
import { lightFactorsNow } from './light';
import { heightFactor, type Eyes } from './look';
import { faceOf, type Shelf } from './shelves';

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

/** What stands most in its way for these eyes if they look for it, or null if nothing does. */
export function weaknessOf(world: World, shelf: Shelf, eyes: Eyes): Weakness | null {
  const factors = factorsOf(world, shelf, eyes);
  return factors && weakestOf(factors, shelf.y > eyes.best);
}

/** The same for factors that are known. `isHigh`: it stands above the height they see best at. */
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
