/**
 * How well somebody has done it, from nothing but what they did: whether it covers what it should, whether the
 * turns lie on each other, how hard and how evenly it was pulled, and what became of the end. Nobody is ever told
 * the number. One sees it, and it holds as long as it holds.
 */
import type { Handwork } from '../../world/car/patches/handwork.ts';
import { FINE, STEPS, turnsOf } from '../../world/car/patches/handwork.ts';
import { clamp, mix, smooth } from '../../world/car/sums.ts';

/** Where it hurts, and what it is put on. */
export interface Ground {
  /** Metres along, and radians round or metres across. */
  readonly u: number;
  readonly v: number;
  readonly round: boolean;
  readonly radius: number;
}

/** Metres to each side of a tear that have to be covered with it. */
const TEAR = 0.013;
/** Places at which that is looked up. */
const LOOKS = 9;
/** Metres a turn is wide, by what it is made of. */
const WIDE: Readonly<Record<string, number>> = { tape: 0.0185, tube: 0.029, tights: 0.026, foil: 0.037, card: 0.056, rope: 0.007 };
/** Metres that a thumb is wide. */
const THUMB = 0.0095;

const mean = (all: readonly number[]): number => (all.length === 0 ? 0 : all.reduce((sum, one) => sum + one, 0) / all.length);
const spread = (all: readonly number[]): number => Math.sqrt(mean(all.map((one) => (one - mean(all)) ** 2)));
const every = (marks: readonly number[], size: number, k: number): number[] => marks.filter((_, i) => i % size === k);
/** Half of them are less. */
const middle = (all: readonly number[]): number => [...all].sort((a, b) => a - b)[all.length >> 1] ?? 0;

/** What each half of the doing is worth, for a test to look at. Everything from 0 to 1. */
export interface Neat {
  readonly covers: number;
  readonly even: number;
  readonly firm: number;
  readonly end: number;
  readonly care: number;
}

function wound(work: Handwork, ground: Ground): Neat {
  const along = every(work.marks, 2, 0).map((one) => one * FINE);
  const u = work.place === 'link' ? middle(along) : ground.u;
  const pulls = every(work.marks, 2, 1).map((one) => one / 100);
  const wide = WIDE[work.stuff] ?? 0.02;
  // How many turns lie over each place of the tear.
  const layers = Array.from({ length: LOOKS }, (_, i) => {
    const at = u + ((i / (LOOKS - 1)) * 2 - 1) * TEAR;
    return along.filter((one) => Math.abs(one - at) < wide / 2).length / STEPS;
  });
  const covers = mean(layers.map((one) => 0.62 * smooth(0.15, 0.95, one) + 0.38 * smooth(0.9, 2, one)));
  // From one turn to the next it should always be as far, and never past the one before.
  const steps: number[] = [];
  for (let i = STEPS; i < along.length; i++) steps.push(along[i]! - along[i - STEPS]!);
  const gaps = mean(steps.map((one) => smooth(0.85 * wide, 1.35 * wide, Math.abs(one))));
  const even = clamp(1 - spread(steps) / (0.7 * wide)) * (1 - 0.7 * gaps);
  const firm = smooth(0.12, 0.62, mean(pulls)) * clamp(1.12 - 1.7 * spread(pulls));
  const end = (work.end ?? 0) / 100;
  const turns = smooth(0.7, 2.4, turnsOf(work));
  return { covers, even, firm, end, care: turns * (0.12 + 0.88 * covers) * clamp(0.26 + 0.18 * even + 0.38 * firm + 0.18 * end) };
}

function tied(work: Handwork, { u }: Ground): Neat {
  const along = every(work.marks, 2, 0).map((one) => one * FINE);
  const turns = turnsOf(work);
  // What ties two ends together has no place where it hurts.
  const covers = work.place === 'link' ? 1 : smooth(0.05, 0.02, Math.abs(mean(along) - u));
  const even = clamp(1 - spread(along) / 0.016);
  const end = (work.end ?? 0) / 100;
  const firm = smooth(0.1, 0.8, end);
  const enough = work.stuff === 'tie' ? smooth(0.6, 0.95, turns) : smooth(0.6, 1.9, turns);
  return { covers, even, firm, end, care: enough * (0.35 + 0.65 * covers) * clamp(0.1 + 0.15 * even + 0.75 * firm) };
}

function smeared(work: Handwork, { round, radius, ...hurt }: Ground): Neat {
  const dabs = every(work.marks, 3, 0).map((along, i) => ({
    u: along * FINE, v: round ? (work.marks[i * 3 + 1]! * Math.PI) / 180 : work.marks[i * 3 + 1]! * FINE, much: work.marks[i * 3 + 2]! / 100,
  })).filter(({ much }) => much > 0);
  // A belt has no place where it hurts. It is as good wherever somebody rubs it.
  const { u, v } = work.place === 'link' ? { u: middle(dabs.map((one) => one.u)), v: middle(dabs.map((one) => one.v)) } : hurt;
  const strip = WIDE[work.stuff] !== undefined;
  const reach = strip ? WIDE[work.stuff]! / 2 : THUMB;
  const across = (a: number, b: number): number => (round ? Math.atan2(Math.sin(a - b), Math.cos(a - b)) * radius : a - b);
  const thick = Array.from({ length: LOOKS }, (_, i) => {
    const at = u + ((i / (LOOKS - 1)) * 2 - 1) * TEAR;
    return dabs.reduce((sum, one) => sum + one.much * smooth(reach * 1.15, reach * 0.4, Math.hypot(one.u - at, across(one.v, v))), 0);
  });
  const covers = mean(thick.map((one) => smooth(0.12, 0.8, one)));
  const firm = mean(thick.map((one) => smooth(0.5, strip ? 1.4 : 2.6, one)));
  const even = clamp(1 - spread(thick) / Math.max(0.4, mean(thick)));
  const end = (work.end ?? 0) / 100;
  return { covers, even, firm, end, care: covers * clamp(0.28 + 0.4 * firm + 0.17 * even + 0.15 * end) };
}

function stuffed(work: Handwork): Neat {
  const pushes = work.marks.length / 3;
  let deep = 0;
  const sides = new Set<number>();
  for (let i = 0; i < pushes; i++) {
    const [angle, much, tucks] = [work.marks[i * 3]!, work.marks[i * 3 + 1]!, work.marks[i * 3 + 2]!];
    if (tucks > 50) sides.add(Math.floor((((angle % 360) + 360) % 360) / 72));
    else deep = Math.max(deep, much / 100);
  }
  const even = sides.size / 5;
  return { covers: deep, even, firm: deep, end: even, care: smooth(0.05, 0.6, deep) * clamp(0.22 + 0.42 * deep + 0.36 * even) };
}

function tapped(work: Handwork, { u }: Ground): Neat {
  const at = every(work.marks, 3, 0).map((one) => one * FINE);
  const round = every(work.marks, 3, 1);
  const end = (work.end ?? 0) / 100;
  // Blows all over it, not a hundred on one spot.
  const spots = new Set(at.map((one, i) => `${Math.round(one / 0.012)} ${Math.round(round[i]! / (work.place === 'tube' ? 55 : 120))}`));
  const even = clamp(spots.size / 9);
  const covers = at.length === 0 ? 0.8 : smooth(0.04, 0.012, Math.abs(mean(at) - u));
  return { covers, even, firm: end, end, care: (0.3 + 0.7 * covers) * clamp(0.12 + 0.5 * end + 0.38 * even) };
}

export function neatOf(work: Handwork, ground: Ground): Neat {
  if (work.way === 'wrap') return wound(work, ground);
  if (work.way === 'tie') return tied(work, ground);
  if (work.way === 'smear') return smeared(work, ground);
  return work.way === 'stuff' ? stuffed(work) : tapped(work, ground);
}

/** Metres to each side of the middle of a circle that a hand draws, and how hard that pulls: close by it hangs, at arm's length it is tight. */
export const pullOf = (radius: number, haste: number): number => clamp(mix(0.08, 1, smooth(0.012, 0.075, radius)) - 0.55 * smooth(1.7, 3.6, haste));
