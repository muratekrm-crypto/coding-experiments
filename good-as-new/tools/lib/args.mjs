/** Command line options for all tools, so the same thing has the same name everywhere. */
import { parseArgs } from 'node:util';

export class UsageError extends Error {}

const SHARED = {
  page: { type: 'string' },
  query: { type: 'string' },
  dist: { type: 'string' },
  size: { type: 'string' },
  scale: { type: 'string' },
  full: { type: 'boolean' },
  lock: { type: 'string' },
  sound: { type: 'boolean' },
  timeout: { type: 'string' },
  help: { type: 'boolean', short: 'h' },
};

/** `--at -1,2,3` looks like a forgotten value to `parseArgs`; `--at=-1,2,3` doesn't. */
function joinNegatives(argv, options) {
  const joined = [];
  for (let i = 0; i < argv.length; i++) {
    const next = argv[i + 1];
    const takesText = options[argv[i].replace(/^--/, '')]?.type === 'string';
    if (argv[i].startsWith('--') && takesText && next !== undefined && /^-[\d.]/.test(next)) {
      joined.push(`${argv[i]}=${next}`);
      i++;
    } else joined.push(argv[i]);
  }
  return joined;
}

export function readArgs(own, argv = process.argv.slice(2)) {
  const options = { ...SHARED, ...own };
  try {
    return parseArgs({ args: joinNegatives(argv, options), options, allowPositionals: true });
  } catch (error) {
    throw new UsageError(error.message);
  }
}

export function number(text, name, { min = -Infinity, whole = false } = {}) {
  const value = Number(text);
  if (text.trim() === '' || !Number.isFinite(value) || value < min || (whole && !Number.isInteger(value))) {
    const kind = `${whole ? 'whole ' : ''}number${min > -Infinity ? ` of at least ${min}` : ''}`;
    throw new UsageError(`--${name} needs a ${kind}, not "${text}"`);
  }
  return value;
}

export function vector(text, name) {
  const parts = text.split(',');
  if (parts.length !== 3) throw new UsageError(`--${name} needs x,y,z, not "${text}"`);
  return parts.map((part) => number(part, name));
}

export function list(text) {
  return text.split(',').map((part) => part.trim()).filter((part) => part !== '');
}

/** What `openPage` needs, from the shared options. `defaults` come from a play script. */
export function pageOptions(values, defaults = {}) {
  const text = (name, otherwise) => values[name] ?? defaults[name] ?? otherwise;
  const size = /^(\d+)x(\d+)$/.exec(text('size', '1280x720'));
  if (size === null) throw new UsageError(`--size needs something like 1280x720, not "${text('size')}"`);
  const lock = text('lock', 'refuse');
  if (lock !== 'refuse' && lock !== 'grant') throw new UsageError(`--lock is "grant" or "refuse", not "${lock}"`);
  return {
    page: text('page', 'index.html'),
    query: text('query', ''),
    dist: text('dist', null),
    size: [Number(size[1]), Number(size[2])],
    scale: number(String(text('scale', 1)), 'scale', { min: 0.25 }),
    full: text('full', false),
    lock,
    sound: text('sound', false),
    timeout: number(String(text('timeout', 60)), 'timeout', { min: 1 }),
  };
}
