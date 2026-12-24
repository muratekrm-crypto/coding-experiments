/**
 * A round for strangers: deals the games, puts the shop into one file that runs anywhere, and keeps the
 * truth in a folder of its own. Afterwards it lays what they did beside what was true.
 *
 *   node tools/shop/round.ts --players 4 --jobs 3 --out <folder>    so many players, so many cars each
 *   node tools/shop/round.ts --players 4 --weeks --out <folder>     a life by the calendar for each of them
 *   node tools/shop/round.ts read <folder>                          what they did, and what was true
 *
 * Whoever plays gets the folder `play` and their own number. Nobody who plays sees `truth`.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { rolldown } from 'rolldown';
import { CAUSES } from './deal.ts';
import type { Deal } from './deal.ts';
import { reveal } from './reveal.ts';
import { Shop } from './shop.ts';
import { hash, many } from './vary.ts';

/** One car in so many has nothing at all. */
const HEALTHY = 8;

const { positionals: [what, folder], values } = parseArgs({
  allowPositionals: true,
  options: { players: { type: 'string', default: '4' }, jobs: { type: 'string', default: '3' }, out: { type: 'string' }, seed: { type: 'string' }, weeks: { type: 'boolean', default: false } },
});

/** Every cause once before any comes twice, in an order only the seed knows. */
function causes(seed: number, count: number): (string | null)[] {
  const deck: (string | null)[] = [];
  for (let turn = 0; deck.length < count; turn++) {
    const all = [...CAUSES, ...Array.from({ length: Math.ceil(CAUSES.length / HEALTHY) }, () => null)];
    deck.push(...all.map((one, i) => [hash(`${seed} ${turn} ${i} ${one}`), one] as const).sort(([a], [b]) => a - b).map(([, one]) => one));
  }
  return deck.slice(0, count);
}

const HOW = (games: readonly string[], n: number): string => [
  'Good as New, in words. You have taken over a garage. Somebody brings a car, does the noise, and waits.',
  '',
  'You play by typing what you do, in plain words, one or more things at a time with a semicolon between them:',
  ...games.map((game) => `  node shop.mjs ${n}/${game}.game "start the engine; listen"`),
  `  node shop.mjs ${n}/${games[0]}.game help`,
  `  node shop.mjs ${n}/${games[0]}.game --log ${n}/${games[0]}.txt      everything so far, as text`,
  '',
  'Run it from the folder in which shop.mjs lies. The .game files are the games themselves, and shop.mjs has all the answers in it: open neither.',
].join('\n');

async function deal(out: string, players: number, jobs: number, seed: number, weeks: boolean): Promise<void> {
  const [play, truth] = [join(out, 'play'), join(out, 'truth')];
  mkdirSync(truth, { recursive: true });
  const deck = causes(seed, players * jobs);
  for (let n = 1; n <= players; n++) {
    mkdirSync(join(play, `${n}`), { recursive: true });
    const games = weeks ? ['week'] : Array.from({ length: jobs }, (_, i) => `car-${i + 1}`);
    const openings = games.map((game, i) => {
      const own = hash(`${seed} ${n} ${i}`) % 1e9;
      const dealt: Partial<Deal> = weeks ? { seed: own, week: true } : { seed: own, cause: deck[(n - 1) * jobs + i]! };
      const shop = new Shop(dealt);
      const file = `${game}.game`;
      writeFileSync(join(play, `${n}`, file), shop.save());
      return `${n}/${file}\n\n${shop.opening}`;
    });
    writeFileSync(join(play, `${n}`, 'README.txt'), `${HOW(games, n)}\n\n${openings.map((one) => `---- ${one}`).join('\n\n')}\n`);
  }
  const bundle = await rolldown({ input: fileURLToPath(new URL('play.ts', import.meta.url)), platform: 'node' });
  await bundle.write({ file: join(play, 'shop.mjs'), format: 'esm', minify: true, codeSplitting: false });
  await bundle.close();
  writeFileSync(join(truth, 'as-dealt.txt'), read(out));
  console.log(`Dealt to ${many(players, 'player')}, ${weeks ? 'a calendar' : many(jobs, 'car')} each.\nFor them:  ${play} (each reads README.txt under their own number)\nFor you:   ${truth}\nAfterwards: node tools/shop/round.ts read ${out}`);
}

const numbers = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).filter((one) => one.isDirectory() && /^\d+$/.test(one.name)).map(({ name }) => name).sort((a, b) => Number(a) - Number(b));

/** Everything everybody has done so far, and what it was. The transcripts go beside it. */
function read(out: string): string {
  const [play, truth] = [join(out, 'play'), join(out, 'truth')];
  return numbers(play).flatMap((n) => readdirSync(join(play, n)).filter((file) => file.endsWith('.game')).sort().map((file) => {
    const shop = Shop.load(readFileSync(join(play, n, file), 'utf8'));
    const log = join(truth, `${n}-${file.replace(/\.game$/, '.txt')}`);
    writeFileSync(log, shop.transcript());
    return `==== Player ${n}, ${file.replace(/\.game$/, '')} (${log})\n${reveal(shop)}\n`;
  })).join('\n');
}

if (what === 'read' && folder !== undefined) {
  const told = read(folder);
  writeFileSync(join(folder, 'truth', 'as-played.txt'), told);
  console.log(told);
} else if (what === undefined && values.out !== undefined) {
  await deal(values.out, Number(values.players), Number(values.jobs), values.seed === undefined ? Math.floor(Math.random() * 1e9) : Number(values.seed), values.weeks);
} else {
  console.error('node tools/shop/round.ts --players 4 --jobs 3 --out <folder>   (or --weeks instead of --jobs)\nnode tools/shop/round.ts read <folder>');
  process.exit(1);
}
