/**
 * Plays the game in a terminal, one line at a time.
 *
 *   node tools/shop/play.ts <file> new                    a new game, kept in the file
 *   node tools/shop/play.ts <file> week                   a life by the calendar, from the first morning on
 *   node tools/shop/play.ts <file> "<what I do>"          one or more things, with ; between them
 *   node tools/shop/play.ts <file> help                   what one can do
 *   node tools/shop/play.ts <file> --log <transcript>     everything so far, as text
 *
 * For whoever deals: new --seed 7 --who hayri --cause <cause, or nothing> --day 3 --weather rain
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { CAUSES, DRIVERS } from './deal.ts';
import type { Deal } from './deal.ts';
import { Shop } from './shop.ts';

const { positionals: [file, ...words], values } = parseArgs({
  allowPositionals: true,
  options: {
    seed: { type: 'string' }, who: { type: 'string' }, cause: { type: 'string' }, day: { type: 'string' }, weather: { type: 'string' }, log: { type: 'string' },
  },
});

function leave(why: string): never {
  console.error(why);
  process.exit(1);
}

/** The first answer to a wrong word is which ones there are. */
function oneOf<T extends string>(what: string, value: string | undefined, from: readonly T[]): T | undefined {
  if (value !== undefined && !(from as readonly string[]).includes(value)) leave(`There is no ${what} '${value}'. There are: ${from.join(', ')}`);
  return value as T | undefined;
}

/** The same program goes to strangers as one file (`round.ts`), and there it has another name. */
const SELF = process.argv[1]!.endsWith('.mjs') ? 'node shop.mjs' : 'node tools/shop/play.ts';

if (file === undefined) leave(`${SELF} <file> new, or: ${SELF} <file> week, and then: ${SELF} <file> "help"`);
const line = words.join(' ');

let shop: Shop;
if (line === 'week') {
  shop = new Shop({ week: true, seed: values.seed === undefined ? Math.floor(Math.random() * 1e9) : Number(values.seed) });
  console.log(`${shop.opening}\n(Type "help" for what one can do.)`);
} else if (line === 'new') {
  const cause = oneOf('cause', values.cause, [...CAUSES, 'nothing']);
  const who = oneOf('driver', values.who, DRIVERS);
  const weather = oneOf('weather', values.weather, ['sun', 'grey', 'rain', 'snow'] as const);
  const deal: Partial<Deal> = {
    // Nobody is to know what a seed they didn't choose holds, so it isn't told.
    seed: values.seed === undefined ? Math.floor(Math.random() * 1e9) : Number(values.seed), day: Number(values.day ?? 1),
    ...(who === undefined ? {} : { who }), ...(weather === undefined ? {} : { weather }), ...(cause === undefined ? {} : { cause: cause === 'nothing' ? null : cause }),
  };
  shop = new Shop(deal);
  console.log(`${shop.opening}\n(Type "help" for what one can do.)`);
} else {
  try {
    shop = Shop.load(readFileSync(file, 'utf8'));
  } catch (error) {
    leave(`${(error as Error).message}. Begin with: ${SELF} ${file} new`);
  }
  if (line !== '') console.log(shop.do(line));
  else if (values.log === undefined) console.log(shop.opening);
}
writeFileSync(file, shop.save());
if (values.log !== undefined) writeFileSync(values.log, shop.transcript());
