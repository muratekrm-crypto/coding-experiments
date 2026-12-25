/**
 * The muted test. Six cars with something else wrong with each, and nothing to hear: for each a row
 * of frames from three places where one stands, and strips of paper from eight places on the engine.
 *
 *     node tools/play.mjs tests/seen/muted.play.mjs --out <folder>
 *
 * Whoever is tested gets the folder and nothing else. What was wrong stands beside it in
 * `<folder>-truth.json`, and is for whoever asks.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { print } from './lab.ts';

export const options = { page: 'bench/seen.html', size: '960x540' };

const TROUBLES = [
  ['alt_bearing', true], ['plug_fouled', true], ['belt_slack', false], ['tappet_loose', true], ['vacuum_leak', true], ['manifold_leak', false],
];
const PLACES = ['block', 'rocker', 'manifold', 'alternator', 'pump', 'belt', 'carb', 'tail'];

const TABLE = `# What a week in the shop has taught you

**Paper that jumps out of the metal**
White chips: something ticks. Dark round blots: it knocks. Yellow zigzags: a squeal. Brown crumbs: a growl. Thin curls: a hiss. Red bursts: a pop. Small grey flakes: what every healthy engine does. An empty outline: here should have been a beat.

It pops out where the noise is loudest for whoever stands there, one piece for every beat, a stream for what goes on.

**Strips.** Blue is what the rod feels where it stands, red is a dot for every turn of the crank. A cylinder fires every second dot, so four of them make two hills from dot to dot. healthy-strips.png is a car without any trouble.

**Where things are,** seen from the front with the bonnet up: rocker cover in the middle on top, exhaust manifold and carburettor at its sides, belt with alternator and water pump at the near end.

**The pictures.** 1-front.png is a row of frames from in front of the first car, a twenty-fourth of a second between two of them, 1-top.png from closer by, 1-tail.png at the exhaust. In 1-strips.png the rod stood, from top to bottom, on: block, rocker cover, exhaust manifold, alternator, water pump, belt, carburettor, exhaust pipe.

Say for each car what kind of noise it is, where it comes from, and what you'd open first.
`;

export default async ({ gan, state, step, strip, log }) => {
  const out = process.argv[process.argv.indexOf('--out') + 1];
  mkdirSync(out, { recursive: true });
  const listen = async () => {
    const strips = [];
    for (const rod of PLACES) {
      await gan('send', { rod, cranking: 1 });
      await step(1.6);
      await gan('send', { tear: true });
      strips.push((await state()).strips[0]);
    }
    await gan('send', { away: true, cranking: 0, rod: null });
    return strips;
  };
  await gan('light', 'morning');
  await gan('send', { cause: null, hot: true });
  print(`${out}/healthy-strips.png`, await listen(), 4);
  const truth = {};
  // The order comes from the clock: whoever has read this file still doesn't know it.
  const order = TROUBLES.map((one) => [Math.random(), one]).sort(([a], [b]) => a - b).map(([, one]) => one);
  for (const [i, [cause, hot]] of order.entries()) {
    truth[i + 1] = `${cause}, ${hot ? 'hot' : 'cold'}`;
    await gan('send', { cause, hot, rod: null });
    for (const from of ['front', 'top', 'tail']) {
      await gan('cam', from);
      await step(0.3);
      await strip(`${i + 1}-${from}`, 6, 1 / 24);
    }
    print(`${out}/${i + 1}-strips.png`, await listen(), 4);
  }
  writeFileSync(`${out}/table.md`, TABLE);
  writeFileSync(`${out}-truth.json`, JSON.stringify(truth, null, 2));
  log(`The six are in ${out}. What was wrong is beside it: not before they have answered.`);
};
