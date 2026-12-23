// What the small command lines share.
import { parseArgs } from 'node:util';
import { openGame } from './browser.mjs';

const COMMON = {
  file: { type: 'string' },
  url: { type: 'string' },
  size: { type: 'string', default: '1280x720' },
  scale: { type: 'string', default: '1' },
  crop: { type: 'string' },
  eval: { type: 'string', multiple: true, default: [] },
  wait: { type: 'string', default: '0' },
  help: { type: 'boolean', short: 'h' },
};

/**
 * Reads the command line, opens the game, hands it to `work`, and ends with code 1 if the page had errors.
 * @param {string} usage
 * @param {Record<string, any>} extra more options, as for parseArgs
 * @param {(game: any, options: any, out: string, crop: any) => Promise<unknown>} work
 */
export async function cli(usage, extra, work) {
  /** @returns {never} */
  const stop = (/** @type {string} */ why) => {
    console.error(`${why}\n\n${usage}`);
    process.exit(2);
  };
  const numbers = (/** @type {string} */ name, /** @type {string} */ text, /** @type {RegExp} */ form) =>
    form.test(text) ? text.split(/[x,]/).map(Number) : stop(`--${name} ${text}: not understood`);

  let parsed;
  try {
    parsed = parseArgs({ allowPositionals: true, options: /** @type {any} */ ({ ...COMMON, ...extra }) });
  } catch (e) {
    stop(/** @type {Error} */ (e).message);
  }
  const options = /** @type {any} */ (parsed.values);
  if (options.help) return console.log(usage);
  if (parsed.positionals.length !== 1) stop('Name one picture to write.');
  for (const name of ['scale', 'wait', 'step', 'frames', 'ms', 'columns', 'thumb']) {
    if (options[name] !== undefined) [options[name]] = numbers(name, options[name], /^\d+(\.\d+)?$/);
  }
  const [width, height] = numbers('size', options.size, /^\d+x\d+$/);
  const [x, y, w, h] = options.crop ? numbers('crop', options.crop, /^\d+,\d+,\d+,\d+$/) : [];
  const crop = options.crop && { x, y, width: w, height: h };

  const [out] = parsed.positionals;
  const game = await openGame({ file: options.file, url: options.url, width, height, scale: options.scale });
  try {
    await work(game, options, out, crop);
    console.log(out);
  } finally {
    await game.close();
  }
  if (game.errors.length) {
    console.error(game.errors.join('\n'));
    process.exitCode = 1;
  }
}
