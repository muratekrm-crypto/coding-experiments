/** Plays a script with a real mouse and a real keyboard. `node tools/play.mjs --help` */
import { existsSync, mkdirSync } from 'node:fs';
import { getPriority, setPriority } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pageOptions, readArgs, UsageError } from './lib/args.mjs';
import { takeBlindPlace } from './lib/lock.mjs';
import { main, openPage } from './lib/page.mjs';
import { ExpectError, makePlayer } from './lib/player.mjs';

/** As nice as the tests of the queue. */
const POLITE = 5;

const USAGE = `node tools/play.mjs <script.mjs> [options]

The script:
  export const options = { page: 'bench/harness.html' };   // the options below, all of them optional
  export default async ({ click, drag, key, expect, state }) => {
    await click('button');
    expect((await state()).lamp, 'the button switches the lamp on');
  };

Options, which win over those in the script
  --page <file>  --query <text>  --dist <folder>  --size 1280x720  --scale 1
  --lock grant         pointer lock works, in full Chromium. Default: it is refused
  --full               full Chromium without granting pointer lock
  --sound              with a sound card, for whoever measures what comes out of it. As dear as the whole game
  --draw-all           draws every frame, not only those on pictures. Many times slower
  --blind              takes no pictures, only says where they would be, and so doesn't wait for a render slot
  --out <folder>       for pictures, default shots/<name of the script>
  --timeout <seconds>  for loading, default 60

All helpers are listed in docs/testing.md.`;

await main(USAGE, async () => {
  const { values, positionals } = readArgs({ out: { type: 'string' }, 'draw-all': { type: 'boolean' }, blind: { type: 'boolean' } });
  if (positionals.length !== 1) throw new UsageError('One script, please');
  const file = resolve(positionals[0]);
  if (!existsSync(file)) throw new UsageError(`There is no script ${file}`);
  const script = await import(pathToFileURL(file).href);
  if (typeof script.default !== 'function') throw new UsageError(`${file} has no default function to run`);
  const options = {
    ...pageOptions(values, script.options),
    drawAll: values['draw-all'] ?? script.options?.drawAll ?? false,
    blind: values.blind ?? script.options?.blind ?? false,
  };
  if (options.blind && options.drawAll) throw new UsageError('Blind, and every frame drawn? One of them, please');
  const out = values.out ?? join('shots', basename(file).replace(/(\.play)?\.m?js$/, ''));
  mkdirSync(out, { recursive: true });

  // Nobody waits for a blind one, so it leaves the processor to those who can't choose.
  if (options.blind && getPriority() === 0) setPriority(POLITE);
  // Without a picture in it a page needs no place among those who draw.
  const slot = script.options?.draws === false ? async () => () => {} : options.blind ? takeBlindPlace : undefined;
  const session = await openPage(options, 'play', slot);
  const player = makePlayer(session, { out, options });
  const began = Date.now();
  try {
    await player.begin();
    await script.default(player.helpers);
  } catch (error) {
    if (!(error instanceof ExpectError)) console.error(error.stack);
    const picture = join(out, 'failed.png');
    // The page may be beyond taking pictures, and then the first error is the one that counts.
    await session.picture(picture).then(() => console.log(picture), () => {});
    throw error;
  }
  await session.close();
  if (session.problems.length === 0) {
    console.log(`ok  ${basename(file)}: ${player.played().toFixed(1)} s of game in ${((Date.now() - began) / 1000).toFixed(1)} s, ${player.checks()} checks`);
  }
  return session;
});
