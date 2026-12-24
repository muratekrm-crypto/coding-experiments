/**
 * A drive, told by whoever sat at the wheel: what there was to hear, where, and in the order in which
 * the road goes. What wasn't there is told as well, because that is half of it.
 */
import type { Observation } from '../../src/sim/index.ts';
import type { Bench } from './bench.ts';
import { grade, noise } from './ears.ts';
import type { Ears } from './ears.ts';
import { enough } from './stops.ts';
import { cap, list, together } from './vary.ts';

type Driven = Extract<Observation, { test: 'drive' }>;
type Way = Driven['places'][string][number];

/** One noise, all the way round. */
interface Followed {
  worst: Way;
  at: { place: string; loud: number }[];
}

const STARTS: Record<string, string> = {
  grating: 'Out of the gate, and over the grating.', cobbles: 'You take it down to the cobbles.', hill_up: 'You take it to the hill, second gear, foot down.', hill_down: 'Up without a word, and then down the hill with the foot off.',
  quince: 'As far as the quince, round it, and home.', straight: 'Out to the straight, and foot down.', light: 'You drive up to the light and brake hard.', home: 'Up our street and back.',
};

function follow(places: Driven['places']): Followed[] {
  const all = new Map<string, Followed>();
  for (const [place, noises] of Object.entries(places)) {
    for (const one of noises) {
      const key = `${one.kind}, ${one.beat}`;
      const told = all.get(key) ?? { worst: one, at: [] };
      if (one.loud > told.worst.loud) told.worst = one;
      if (!told.at.some((there) => there.place === place)) told.at.push({ place, loud: one.loud * (one.times > 0 ? 1 : one.share) });
      all.set(key, told);
    }
  }
  return [...all.values()].sort((a, b) => b.worst.loud - a.worst.loud);
}

const middle = ([low, high]: readonly [number, number], to: number): number => Math.round((low + high) / 2 / to) * to;

export function tellDrive(bench: Bench, ears: Ears, { mood, home, pulls, where, places, stopped }: Driven, over: string | null): string {
  if (!mood.runs) return bench.say('no drive', "It won't start, so nobody drives anywhere.", 'You sit at the wheel, and stay in the pit.');
  const say = (key: string, ...shapes: readonly string[]): string => bench.say(key, ...shapes);
  const start = over === null ? say('drive', 'Round the block: grating, cobbles, up the hill, down again, round the quince, the straight, the light, home.', 'Once round, window down, radio off.', 'You take it round. The whole loop, as everybody does.') : STARTS[over] ?? `You drive ${where[over]}.`;
  const order = Object.keys(where);
  const told = follow(places).slice(0, 2).map(({ worst, at }, i) => {
    const { between: { rpm, kmh }, times, beat, from } = worst;
    const most = at.reduce((sum, { loud }) => Math.max(sum, loud), 0);
    const there = at.filter(({ loud }) => loud > 0.5 * most).sort((a, b) => order.indexOf(a.place) - order.indexOf(b.place)).map(({ place }) => where[place]!);
    const often = beat === 'once' ? grade(times, ', again and again', [2, ''], [4, ', two or three times']) : '';
    const only = rpm !== null ? `. Only round about ${middle(rpm, 100)} revs; above and below that it isn't there` : kmh !== null ? `. Only round about ${middle(kmh, 5)} kilometres an hour; faster or slower, and it is gone`
      : over !== null ? '' : at.length > 5 ? ', all the way round' : `. ${cap(list(there))}`;
    const quiet = over !== null || at.length > 5 || rpm !== null || kmh !== null ? '' : order.filter((place) => places[place] !== undefined && !at.some((one) => one.place === place)).slice(0, 2).map((place) => where[place]!);
    const silent = quiet === '' || quiet.length === 0 ? '' : ` ${say('quiet there', `Nothing of it ${list(quiet, 'or')}.`, `${cap(list(quiet, 'and'))} it is quiet.`)}`;
    const what = `${noise(worst)} from ${from}${beat === 'once' ? '' : `, ${ears.beat(beat)}`}`;
    return `${i === 0 ? cap(what) : `And ${what}`}${often}${only}.${silent}`;
  });
  const pull = pulls === 0 ? '' : grade(pulls, say('pulls young', 'On the straight, foot down: it goes like a young one.', 'It jumps when you put your foot down.'), [0.95, 'With the foot on the floor it hardly gets away.'], [1.25, 'With the foot down it is tired and flat.'],
    [3, say('pulls well', 'It pulls as such a car does.', 'With the foot down it goes, not more and not less.')]);
  return together(start, told.length === 0 ? say('quiet drive', 'You hear the wind, the tyres, and a dog.', 'Nothing speaks up, all the way.') : told.join(' '), stopped !== null ? enough(say, stopped, true) : !home ? "It doesn't get home by itself. Two boys help to push." : pull);
}
