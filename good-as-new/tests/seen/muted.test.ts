/**
 * Six troubles told apart by paper alone, with rules a player could have on a note: put the rod in
 * eight places, look where the line is wilder than on a healthy car, and then at what it looks like
 * there. The rules get strips and nothing else, so they fail if a noise is drawn wrong, too small,
 * or in the wrong place.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CauseId } from '../../src/sim/index.ts';
import { FINE, lineOf } from '../../src/world/fx/strip.ts';
import type { Strip } from '../../src/world/fx/strip.ts';
import { idling, strip } from './lab.ts';

const PLACES = ['block', 'rocker', 'manifold', 'alternator', 'pump', 'belt', 'carb', 'tail'] as const;
type Place = (typeof PLACES)[number];

/** What an eye sees in a line. */
function look(one: Strip) {
  const raw = lineOf(one);
  const middle = raw.reduce((sum, mm) => sum + mm, 0) / raw.length;
  const line = raw.map((mm) => mm - middle);
  const wild = Math.sqrt(line.reduce((sum, mm) => sum + mm * mm, 0) / line.length);
  // Laid over itself, two dots and two dots: what stays is what the crank does, the rest has a life of its own.
  const [bins, many] = [Array<number>(48).fill(0), Math.floor((one.dots.length - 1) / 2)];
  for (let k = 0; k < many; k++) {
    const [a, b] = [one.dots[2 * k] as number, one.dots[2 * k + 2] as number];
    for (let j = 0; j < bins.length; j++) bins[j] = (bins[j] as number) + (line[Math.round((a + ((b - a) * j) / bins.length) * FINE)] ?? 0) / many;
  }
  const kept = Math.sqrt(bins.reduce((sum, mm) => sum + mm * mm, 0) / bins.length);
  let hills = 0;
  for (let i = 1; i < line.length; i++) if ((line[i - 1] as number) < 0 && (line[i] as number) >= 0) hills++;
  const turns = (one.long * (one.dots.length - 1)) / ((one.dots.at(-1) as number) - (one.dots[0] as number));
  // Hills for every two turns: four cylinders make four.
  return { wild, regular: (kept / wild) ** 2, spike: Math.max(...bins) / kept, hills: (hills * 2) / turns };
}

const healthy = Object.fromEntries(PLACES.map((place) => [place, look(strip(idling(null, true), place, 3).strip).wild])) as Record<Place, number>;

/** The note on the wall. */
function guess(strips: Record<Place, Strip>): string {
  const place = [...PLACES].sort((a, b) => look(strips[b]).wild / healthy[b] - look(strips[a]).wild / healthy[a])[0] as Place;
  const { regular, spike, hills } = look(strips[place]);
  const tail = look(strips.tail);
  if (tail.hills < 3.4 && tail.regular < 0.9) return 'three hills and a gap: a cylinder is dead';
  if (regular > 0.9 && spike > 3.4) return `one spike every second dot, at the ${place}`;
  if (hills > 9) return `fine and wild, a hiss at the ${place}`;
  if (regular < 0.3) return `crumbs that follow nothing, at the ${place}`;
  return `waves that swell and fade, at the ${place}`;
}

const TROUBLES: readonly [CauseId, hot: boolean, RegExp][] = [
  ['plug_fouled', true, /dead/],
  ['tappet_loose', true, /spike.*rocker/],
  ['manifold_leak', false, /spike.*manifold/],
  ['alt_bearing', true, /crumbs.*(alternator|belt)/],
  ['belt_slack', false, /waves.*belt/],
  ['vacuum_leak', true, /hiss.*carb/],
];

test('six troubles are told apart by their strips alone', () => {
  const said = TROUBLES.map(([cause, hot, wanted]) => {
    const strips = Object.fromEntries(PLACES.map((place) => [place, strip(idling(cause, hot), place, 3).strip])) as Record<Place, Strip>;
    return { cause, wanted, says: guess(strips) };
  });
  for (const { cause, wanted, says } of said) assert.match(says, wanted, cause);
  assert.equal(new Set(said.map(({ says }) => says)).size, TROUBLES.length);
});
