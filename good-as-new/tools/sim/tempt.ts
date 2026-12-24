/**
 * Prints the three ways out of every fault: `node tools/sim/tempt.ts [cause …]`. What each costs, how
 * long it takes, how many days it holds with four owners, and what they notice then. Five cars each,
 * and the one in the middle. This is the table in `docs/sim.md`.
 */
import { heldWith, LONG, OWNERS, priceOf, seedsWith, STYLES, WAYS } from './ways.ts';
import type { Held } from './ways.ts';

const SEEDS = [1, 2, 3, 4, 5];
/** Half the plugs have fouled because of something else, and that is another story. */
const TWICE = { plug_fouled: [['nothing behind it', false], ['and a reason', true]] } as const;

/** The faults, and those that are two stories twice, with five cars each. */
function* stories(causes: readonly string[]): Generator<{ cause: string; name: string; seeds: readonly number[] }> {
  for (const cause of causes) {
    const twice = (TWICE as Partial<Record<string, (typeof TWICE)[keyof typeof TWICE]>>)[cause];
    if (twice === undefined) yield { cause, name: `\`${cause}\``, seeds: SEEDS };
    else for (const [why, has] of twice) yield { cause, name: `\`${cause}\`, ${why}`, seeds: seedsWith(cause, has, SEEDS.length) };
  }
}

const middle = <T>(all: readonly T[], much: (one: T) => number): T => [...all].sort((a, b) => much(a) - much(b))[all.length >> 1]!;

/** What was said most often when it was over. */
function mostly(byes: readonly string[]): string {
  const often = new Map<string, number>();
  for (const bye of byes) often.set(bye, (often.get(bye) ?? 0) + 1);
  return [...often].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([bye]) => bye).join(', or ');
}

const only = process.argv.slice(2);
console.log(`| fault | way | lira | minutes | ${OWNERS.join(' | ')} | goodbye |\n|---|---|--:|--:|${OWNERS.map(() => '--:|').join('')}---|`);
for (const { cause, name, seeds } of stories(only.length > 0 ? only : Object.keys(WAYS))) {
  for (const style of STYLES) {
    const prices = seeds.map((seed) => priceOf(cause, style, seed));
    const held = OWNERS.map((owner) => seeds.map((seed) => heldWith(cause, style, owner, seed)));
    const days = held.map((all: Held[]) => middle(all, (one) => one.days).days);
    // Whoever was still content at the end has nothing to say, whatever happened to one car in five.
    const byes = held.filter((_, i) => days[i]! < LONG).flat().flatMap(({ bye }) => (bye === null ? [] : [bye]));
    console.log(`| ${[
      style === 'proper' ? name : '', `**${style}**: ${WAYS[cause]![style].does}`,
      middle(prices, (one) => one.lira).lira.toFixed(0), middle(prices, (one) => one.minutes).minutes.toFixed(0),
      ...days.map((n) => (n >= LONG ? `${LONG}+` : n.toFixed(0))), mostly(byes),
    ].join(' | ')} |`);
  }
}
